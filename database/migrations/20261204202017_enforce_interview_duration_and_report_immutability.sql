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

ALTER TABLE public.interview_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS interview_reports_self_access ON public.interview_reports;
DROP POLICY IF EXISTS interview_reports_self_read ON public.interview_reports;
DROP POLICY IF EXISTS interview_reports_self_insert ON public.interview_reports;
DROP POLICY IF EXISTS interview_reports_self_delete ON public.interview_reports;

CREATE POLICY interview_reports_self_read ON public.interview_reports FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.interview_sessions isess
    WHERE isess.id = interview_reports.session_id
      AND isess.user_id = (SELECT auth.uid())
  )
);

CREATE POLICY interview_reports_self_insert ON public.interview_reports FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.interview_sessions isess
    WHERE isess.id = interview_reports.session_id
      AND isess.user_id = (SELECT auth.uid())
  )
);