-- =====================================================================
-- Migration: 20261204_01_batch2_schema_and_storage.sql
-- Purpose:   Sync users security columns,
--            immutable interview_reports + confidence_score, UTC defaults,
--            status/difficulty CHECK constraints, security_audit_logs,
--            private storage buckets ('resumes', 'reports') & policies,
--            and composite user list indexes.
-- Note:      Non-destructive; never deletes existing user data.
-- =====================================================================

SET TIME ZONE 'UTC';

-- 1. Users: role, verification, and lockout columns
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_failed_login_attempts_check') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_failed_login_attempts_check CHECK (failed_login_attempts >= 0);
  END IF;
END $$;
-- 2. Legacy Roadmaps: retain this step for existing installations only
DO $$
BEGIN
  IF to_regclass('public.roadmaps') IS NOT NULL THEN
    ALTER TABLE public.roadmaps
      ADD COLUMN IF NOT EXISTS plan JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active',
      ADD COLUMN IF NOT EXISTS progress_percentage NUMERIC(5,2) NOT NULL DEFAULT 0;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'roadmaps_status_check') THEN
      ALTER TABLE public.roadmaps
        ADD CONSTRAINT roadmaps_status_check CHECK (status IN ('active', 'archived'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'roadmaps_progress_percentage_check') THEN
      ALTER TABLE public.roadmaps
        ADD CONSTRAINT roadmaps_progress_percentage_check CHECK (progress_percentage BETWEEN 0 AND 100);
    END IF;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_roadmap_per_user
      ON public.roadmaps (user_id)
      WHERE status = 'active';
  END IF;
END $$;

-- 3. Interview reports: confidence_score + immutable UPDATE protection
ALTER TABLE public.interview_reports
  ADD COLUMN IF NOT EXISTS confidence_score NUMERIC(5,2);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'interview_reports_confidence_score_check') THEN
    ALTER TABLE public.interview_reports
      ADD CONSTRAINT interview_reports_confidence_score_check
      CHECK (confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 100));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.prevent_interview_report_update()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'interview_reports rows are immutable and cannot be updated';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_interview_reports_immutable ON public.interview_reports;
CREATE TRIGGER trg_interview_reports_immutable
  BEFORE UPDATE ON public.interview_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_interview_report_update();

-- 4. Status/difficulty CHECK constraints and UTC defaults
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'subjects_difficulty_check') THEN
    ALTER TABLE public.subjects ADD CONSTRAINT subjects_difficulty_check CHECK (difficulty IN ('Easy', 'Medium', 'Hard'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'questions_difficulty_check') THEN
    ALTER TABLE public.questions ADD CONSTRAINT questions_difficulty_check CHECK (difficulty IN ('Easy', 'Medium', 'Hard'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'domain_questions_difficulty_check') THEN
    ALTER TABLE public.domain_questions ADD CONSTRAINT domain_questions_difficulty_check CHECK (difficulty IN ('Easy', 'Medium', 'Hard'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'interview_sessions_status_check') THEN
    ALTER TABLE public.interview_sessions ADD CONSTRAINT interview_sessions_status_check CHECK (status IN ('in_progress', 'completed', 'abandoned'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'interview_sessions_difficulty_check') THEN
    ALTER TABLE public.interview_sessions ADD CONSTRAINT interview_sessions_difficulty_check CHECK (difficulty IN ('Easy', 'Medium', 'Hard'));
  END IF;
  IF to_regclass('public.roadmap_milestones') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'roadmap_milestones_status_check') THEN
    ALTER TABLE public.roadmap_milestones ADD CONSTRAINT roadmap_milestones_status_check CHECK (status IN ('pending', 'in_progress', 'completed'));
  END IF;
END $$;

-- 5. Security audit logs table
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100) NULL,
  resource_id TEXT NULL,
  ip_address VARCHAR(64) NULL,
  user_agent TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT TIMEZONE('UTC', NOW())
);

-- 6. Private Storage buckets ('resumes', 'reports') with owner-only RLS policies
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('resumes', 'resumes', FALSE),
  ('reports', 'reports', FALSE)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS resumes_owner_access ON storage.objects;
CREATE POLICY resumes_owner_access
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'resumes'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS reports_owner_access ON storage.objects;
CREATE POLICY reports_owner_access
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'reports'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'reports'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- 7. Composite user list indexes
CREATE INDEX IF NOT EXISTS idx_resume_analysis_user_uploaded_desc
  ON public.resume_analysis (user_id, uploaded_at DESC);

CREATE INDEX IF NOT EXISTS idx_linkedin_analysis_user_analyzed_desc
  ON public.linkedin_analysis (user_id, analyzed_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_user_created_desc
  ON public.projects (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created_desc
  ON public.notifications (user_id, created_at DESC);

DO $$
BEGIN
  IF to_regclass('public.roadmaps') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_roadmaps_user_created_desc
      ON public.roadmaps (user_id, created_at DESC);
  END IF;
END $$;
