-- ApplyTrack: Settings
-- Non-destructive: extends the existing user_preferences row with job,
-- location, employment type, work model, and reminder category preferences.
-- The default CV continues to use documents.is_default_cv from 0003.

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS target_positions TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS preferred_locations TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS employment_types TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS work_models TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS reminder_interviews BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS reminder_assessments BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS reminder_deadlines BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS reminder_follow_ups BOOLEAN NOT NULL DEFAULT TRUE;
