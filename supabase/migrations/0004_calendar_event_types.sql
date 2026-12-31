-- ApplyTrack: Calendar & Reminders
-- Reuses the existing calendar_events table. Normalizes legacy categories,
-- adds the Application Deadline event type, and strengthens RLS so linked
-- applications must belong to the authenticated user.

-- 1. Normalize existing category values before enforcing the allowed set.
UPDATE public.calendar_events
SET category = CASE
  WHEN lower(trim(category)) = 'interview' THEN 'Interview'
  WHEN lower(trim(category)) IN ('assessment', 'test', 'take-home assessment') THEN 'Assessment'
  WHEN lower(trim(category)) IN ('follow-up', 'follow up', 'followup') THEN 'Follow-up'
  WHEN lower(trim(category)) IN ('application deadline', 'deadline') THEN 'Application Deadline'
  ELSE 'Other'
END;

ALTER TABLE public.calendar_events
  ALTER COLUMN category SET DEFAULT 'Interview';

ALTER TABLE public.calendar_events
  DROP CONSTRAINT IF EXISTS calendar_events_category_check;
ALTER TABLE public.calendar_events
  ADD CONSTRAINT calendar_events_category_check
  CHECK (category IN (
    'Interview',
    'Assessment',
    'Follow-up',
    'Application Deadline',
    'Other'
  ));

-- 2. Tighten ownership: a user can only link events to their own applications.
DROP POLICY IF EXISTS "Users can manage their own calendar events"
  ON public.calendar_events;
CREATE POLICY "Users can manage their own calendar events"
  ON public.calendar_events
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND (
      application_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.applications a
        WHERE a.id = calendar_events.application_id
          AND a.user_id = auth.uid()
      )
    )
  );
