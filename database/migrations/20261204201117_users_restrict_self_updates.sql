ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_self_access ON public.users;
DROP POLICY IF EXISTS users_self_read ON public.users;
DROP POLICY IF EXISTS users_self_update ON public.users;

CREATE POLICY users_self_read ON public.users FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = id);

CREATE POLICY users_self_update ON public.users FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = id)
WITH CHECK ((SELECT auth.uid()) = id);

REVOKE UPDATE ON TABLE public.users FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (id, email, streak_count, role, is_verified, failed_login_attempts, locked_until, created_at, updated_at)
ON TABLE public.users FROM PUBLIC, anon, authenticated;
GRANT UPDATE (full_name, target_job_role, experience_level, profile_photo)
ON TABLE public.users TO authenticated;