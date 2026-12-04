# TC-DB-01 — Isolated Database Integration Test Plan

This test plan validates **migrations, constraints, UTC timestamps, immutability triggers, RLS cross-user isolation, composite indexes, seed data minimums, and private Storage policies** against an isolated Postgres/Supabase database before promoting schema changes to staging or production.

---

## 1. Environment & Isolation Setup

1. Spin up an isolated database (either a dedicated Supabase Branch / staging project or local Supabase Postgres via `supabase start`).
2. **Never run against live production data.**
3. Export `DATABASE_URL` pointing to the isolated Postgres instance (and `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` for Storage checks).

---

## 2. Schema, Migrations, RLS, Indexes & Seed Execution Order

Execute scripts in strict order (matching [database/README.md](file:///d:/CrackIt---AI-Based-Interview-Plateform/database/README.md)):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migrations/20261204_01_batch2_schema_and_storage.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/rls.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/indexes.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
```

**Expected outcome:** Zero SQL errors; repeated runs on idempotent sections do not fail or wipe existing rows.

---

## 3. Verification Checks

### 3.1 Tables, Constraints & UTC Timezone
```sql
SELECT current_setting('TIMEZONE'); -- Expected: UTC

-- Verify CHECK constraints reject invalid difficulty / status values
BEGIN;
INSERT INTO interview_sessions (user_id, interview_type, difficulty, target_role, status)
VALUES ('00000000-0000-0000-0000-000000000001', 'Technical', 'Impossible', 'Engineer', 'in_progress');
ROLLBACK; -- Expected: ERROR violates check constraint
```

### 3.2 `interview_reports` Immutability Trigger
```sql
BEGIN;
-- Insert a test session & report, then verify UPDATE is blocked by trigger/policy
UPDATE interview_reports SET overall_score = 99 WHERE id = (SELECT id FROM interview_reports LIMIT 1);
ROLLBACK; -- Expected: EXCEPTION ("interview_reports rows are immutable")
```

### 3.3 Seed Data Minimums
```sql
-- >= 15 topics per subject
SELECT s.subject_name, COUNT(t.id) AS topic_count
FROM subjects s LEFT JOIN topics t ON t.subject_id = s.id
GROUP BY s.id, s.subject_name
HAVING COUNT(t.id) < 15; -- Expected: 0 rows

-- >= 8 domains and >= 30 questions per domain
SELECT d.domain_name, COUNT(dq.id) AS question_count
FROM domains d
LEFT JOIN domain_topics dt ON dt.domain_id = d.id
LEFT JOIN domain_questions dq ON dq.topic_id = dt.id
GROUP BY d.id, d.domain_name
HAVING COUNT(dq.id) < 30; -- Expected: 0 rows
```

### 3.4 Two-User RLS Isolation Tests
Run inside a transaction simulating two distinct Supabase JWT identities (`User A` vs `User B`):
```sql
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
-- Insert owned row as User A into resume_analysis, projects, linkedin_analysis, interview_sessions, roadmaps, notifications

SELECT set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
SELECT COUNT(*) FROM resume_analysis WHERE user_id = '11111111-1111-1111-1111-111111111111'; -- Expected: 0
SELECT COUNT(*) FROM projects WHERE user_id = '11111111-1111-1111-1111-111111111111';        -- Expected: 0
SELECT COUNT(*) FROM linkedin_analysis WHERE user_id = '11111111-1111-1111-1111-111111111111'; -- Expected: 0
SELECT COUNT(*) FROM interview_reports WHERE user_id = '11111111-1111-1111-1111-111111111111'; -- Expected: 0
SELECT COUNT(*) FROM roadmaps WHERE user_id = '11111111-1111-1111-1111-111111111111';        -- Expected: 0
SELECT COUNT(*) FROM notifications WHERE user_id = '11111111-1111-1111-1111-111111111111';   -- Expected: 0
ROLLBACK;
```

### 3.5 Private Storage Buckets & Signed URLs
1. Confirm `storage.buckets` contains `resumes` (`public = false`) and `reports` (`public = false`).
2. Confirm unauthenticated `GET /storage/v1/object/public/resumes/<uid>/<file>.pdf` returns HTTP `400`/`403`/`404`.
3. Upload `<userA>/<sample>.pdf` with User A's JWT -> verify `200`.
4. Attempt download or deletion of `<userA>/<sample>.pdf` with User B's JWT -> verify `403`/`404`.
5. Call `create_signed_url` for User A's file -> verify signed URL downloads with `200`, and expires cleanly after TTL.
