# Database Setup Guide

Run the SQL scripts in the Supabase SQL Editor (or `psql`) in this exact canonical order:

1. `database/schema.sql` — Base tables, constraints, UTC timestamps, and triggers.
2. `database/migrations/*.sql` — Incremental schema, storage bucket, and immutability migrations in chronological filename order.
3. `database/rls.sql` — Row-Level Security policies for tables and private storage buckets (`resumes`, `reports`).
4. `database/indexes.sql` — Performance and composite list indexes (`user_id`, timestamp `DESC`).
5. `database/seed.sql` — Idempotent seed data (`subjects`, `topics`, `questions`, `domains`, `domain_topics`, `domain_questions`, `tags`).

The removal migration drops the standalone Roadmap tables and their stored data. Apply it only when you intend to permanently delete those records. Other scripts use `IF NOT EXISTS`, `CREATE OR REPLACE`, and `ON CONFLICT DO NOTHING` so they are safe to re-run without deleting user data.
