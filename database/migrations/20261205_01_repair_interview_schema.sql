ALTER TABLE public.interview_sessions
  ADD COLUMN IF NOT EXISTS duration_minutes SMALLINT NOT NULL DEFAULT 30;

ALTER TABLE public.interview_sessions
  ADD COLUMN IF NOT EXISTS experience_level VARCHAR(50) NOT NULL DEFAULT '2-4 years',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.interview_questions
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.interview_answers
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.interview_reports
  ADD COLUMN IF NOT EXISTS confidence_score NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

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

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'interview_reports_confidence_score_check'
      AND conrelid = 'public.interview_reports'::regclass
  ) THEN
    ALTER TABLE public.interview_reports
      ADD CONSTRAINT interview_reports_confidence_score_check
      CHECK (confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 100));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'interview_questions_session_sequence_unique'
      AND conrelid = 'public.interview_questions'::regclass
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM public.interview_questions
      GROUP BY session_id, sequence_no
      HAVING COUNT(*) > 1
    ) THEN
      RAISE EXCEPTION 'Cannot enforce unique interview question ordering: duplicate session/sequence rows exist.';
    END IF;
    ALTER TABLE public.interview_questions
      ADD CONSTRAINT interview_questions_session_sequence_unique
      UNIQUE (session_id, sequence_no);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'interview_answers_question_unique'
      AND conrelid = 'public.interview_answers'::regclass
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM public.interview_answers
      GROUP BY question_id
      HAVING COUNT(*) > 1
    ) THEN
      RAISE EXCEPTION 'Cannot enforce one answer per question: duplicate answer rows exist.';
    END IF;
    ALTER TABLE public.interview_answers
      ADD CONSTRAINT interview_answers_question_unique
      UNIQUE (question_id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
