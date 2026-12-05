ALTER TABLE public.interview_sessions
  ADD COLUMN IF NOT EXISTS duration_minutes SMALLINT NOT NULL DEFAULT 30;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'interview_sessions_duration_minutes_check'
      AND conrelid = 'public.interview_sessions'::regclass
  ) THEN
    ALTER TABLE public.interview_sessions
      ADD CONSTRAINT interview_sessions_duration_minutes_check
      CHECK (duration_minutes IN (15, 30, 45, 60));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
