-- ApplyTrack: Simplify recruitment stage + application status into one current status.
-- Non-destructive migration: updates existing status values in place, preserves IDs,
-- application data, and historical application_events rows. The legacy `stage`
-- column is intentionally retained (not dropped) for backwards compatibility.

-- 1. Map existing records to the 8-status workflow.
--    - Rejected / Accepted / Withdrawn statuses always win.
--    - Active + pipeline stage keeps that stage.
--    - Active + Completed maps to Accepted.
UPDATE public.applications
SET status = CASE
  WHEN status = 'Rejected' THEN 'Rejected'
  WHEN status = 'Accepted' THEN 'Accepted'
  WHEN status = 'Withdrawn' THEN 'Withdrawn'
  WHEN stage = 'Completed' THEN 'Accepted'
  WHEN stage IN ('Applied', 'Screening', 'Assessment', 'Interview', 'Offering')
    THEN stage
  ELSE 'Applied'
END
WHERE status IN ('Active', 'Rejected', 'Accepted', 'Withdrawn');

-- 2. New applications start at the Applied status.
ALTER TABLE public.applications
  ALTER COLUMN status SET DEFAULT 'Applied';

-- 3. Index for status-based queries/filtering per user.
CREATE INDEX IF NOT EXISTS idx_applications_user_status
  ON public.applications(user_id, status);

-- 4. Enforce the single-status values going forward.
ALTER TABLE public.applications
  DROP CONSTRAINT IF EXISTS applications_status_check;
ALTER TABLE public.applications
  ADD CONSTRAINT applications_status_check
  CHECK (status IN (
    'Applied',
    'Screening',
    'Assessment',
    'Interview',
    'Offering',
    'Accepted',
    'Rejected',
    'Withdrawn'
  ));
