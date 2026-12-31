-- ApplyTrack: Document Management
-- Non-destructive: extends the existing documents table, adds the many-to-many
-- application_documents join table, migrates legacy single-application links,
-- and provisions a private Supabase Storage bucket with owner-scoped policies.

-- 1. Extend existing documents metadata.
UPDATE public.documents
SET document_type = 'CV/Resume'
WHERE document_type IN ('Resume', 'CV', 'CV / Resume');

UPDATE public.documents
SET document_type = 'Other'
WHERE document_type NOT IN (
  'CV/Resume',
  'Cover Letter',
  'Portfolio',
  'Certificate',
  'Other'
);

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS file_name TEXT,
  ADD COLUMN IF NOT EXISTS is_default_cv BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.documents
  ALTER COLUMN document_type SET DEFAULT 'CV/Resume';

ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_document_type_check;
ALTER TABLE public.documents
  ADD CONSTRAINT documents_document_type_check
  CHECK (document_type IN (
    'CV/Resume',
    'Cover Letter',
    'Portfolio',
    'Certificate',
    'Other'
  ));

ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_default_cv_check;
ALTER TABLE public.documents
  ADD CONSTRAINT documents_default_cv_check
  CHECK (NOT is_default_cv OR document_type = 'CV/Resume');

CREATE UNIQUE INDEX IF NOT EXISTS idx_documents_one_default_cv_per_user
  ON public.documents(user_id)
  WHERE is_default_cv = TRUE;

CREATE INDEX IF NOT EXISTS idx_documents_user_type
  ON public.documents(user_id, document_type);

CREATE INDEX IF NOT EXISTS idx_documents_user_created_at
  ON public.documents(user_id, created_at DESC);

DROP TRIGGER IF EXISTS set_documents_updated_at ON public.documents;
CREATE TRIGGER set_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 2. Many-to-many application <-> document links.
CREATE TABLE IF NOT EXISTS public.application_documents (
  application_id BIGINT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (application_id, document_id)
);

CREATE INDEX IF NOT EXISTS idx_application_documents_user_id
  ON public.application_documents(user_id);
CREATE INDEX IF NOT EXISTS idx_application_documents_document_id
  ON public.application_documents(document_id);

-- Preserve legacy single-application document links.
INSERT INTO public.application_documents (application_id, document_id, user_id, created_at)
SELECT d.application_id, d.id, d.user_id, d.created_at
FROM public.documents d
JOIN public.applications a
  ON a.id = d.application_id
 AND a.user_id = d.user_id
WHERE d.application_id IS NOT NULL
ON CONFLICT (application_id, document_id) DO NOTHING;

ALTER TABLE public.application_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own application documents"
  ON public.application_documents;
CREATE POLICY "Users can manage their own application documents"
  ON public.application_documents
  FOR ALL
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.applications a
      WHERE a.id = application_id
        AND a.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1
      FROM public.documents d
      WHERE d.id = document_id
        AND d.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.applications a
      WHERE a.id = application_id
        AND a.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1
      FROM public.documents d
      WHERE d.id = document_id
        AND d.user_id = auth.uid()
    )
  );

-- 3. Private storage bucket for document files.
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'documents',
  'documents',
  FALSE,
  10485760,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 4. Storage object RLS: users can only access files under their own user folder.
DROP POLICY IF EXISTS "Users can manage their own document files"
  ON storage.objects;
CREATE POLICY "Users can manage their own document files"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
