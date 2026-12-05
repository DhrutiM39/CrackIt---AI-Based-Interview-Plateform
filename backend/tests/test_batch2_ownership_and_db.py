from pathlib import Path
import re
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.core import rate_limit as rl, security
from app.main import app
from app.services import audit_service, interview_service, report_service, resume_service

REPO_ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(autouse=True)
def _reset_limiter():
    rl.rate_limiter.reset()
    yield
    rl.rate_limiter.reset()


def _token_for(user_id: str, email: str) -> str:
    return security.create_access_token(
        {"sub": user_id, "email": email, "full_name": user_id, "role": "user", "is_verified": True}
    )


class FakeTable:
    def __init__(self, tables: dict, name: str):
        self.tables = tables
        self.name = name
        self.filters = []
        self.op = "select"
        self.payload = None
        self._limit = None

    def select(self, *_args, **_kwargs):
        self.op = "select"
        return self

    def eq(self, field, value):
        self.filters.append((field, value))
        return self

    def in_(self, field, values):
        self.filters.append((field, set(values)))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, value):
        self._limit = value
        return self

    def update(self, payload):
        self.op = "update"
        self.payload = payload
        return self

    def delete(self):
        self.op = "delete"
        return self

    def execute(self):
        rows = self.tables.setdefault(self.name, [])

        def match(row):
            for field, val in self.filters:
                if isinstance(val, set):
                    if row.get(field) not in val:
                        return False
                elif row.get(field) != val:
                    return False
            return True

        matched = [r for r in rows if match(r)]
        if self.op == "update":
            updated = []
            for r in matched:
                r.update(self.payload)
                updated.append(dict(r))
            return SimpleNamespace(data=updated, count=len(updated))
        if self.op == "delete":
            self.tables[self.name] = [r for r in rows if not match(r)]
            return SimpleNamespace(data=matched, count=len(matched))
        data = matched[: self._limit] if self._limit else matched
        return SimpleNamespace(data=data, count=len(data))


class FakeStorageBucket:
    def __init__(self):
        self.uploaded = {}
        self.removed = []
        self.public_url_called = False

    def upload(self, path, data, opts):
        self.uploaded[path] = (data, opts)

    def create_signed_url(self, path, expires_in):
        return {"signedURL": f"https://signed.example.com/{path}?expires={expires_in}"}

    def get_public_url(self, path):
        self.public_url_called = True
        return f"https://public.example.com/{path}"

    def remove(self, paths):
        self.removed.extend(paths)


class FakeSupabase:
    def __init__(self, tables):
        self.tables = tables
        self.bucket = FakeStorageBucket()
        self.storage = SimpleNamespace(from_=lambda _name: self.bucket)

    def table(self, name):
        return FakeTable(self.tables, name)


def test_two_user_cross_access_denied_for_all_six_modules(monkeypatch):
    import app.api.linkedin as linkedin_api
    import app.api.notifications as notifications_api
    import app.api.projects as projects_api
    import app.api.resume as resume_api

    owner_a = "user-a"
    other_b = "user-b"

    tables = {
        "resume_analysis": [
            {
                "id": 10,
                "user_id": owner_a,
                "resume_file_url": f"{owner_a}/doc.pdf",
                "ats_score": 88,
                "ai_feedback": "{}",
            }
        ],
        "resume_skills": [],
        "projects": [
            {
                "id": 20,
                "user_id": owner_a,
                "project_title": "Owner Project",
                "description": "Desc",
                "project_analysis": None,
            }
        ],
        "linkedin_analysis": [
            {
                "id": 30,
                "user_id": owner_a,
                "linkedin_url": "https://linkedin.com/in/owner-a",
                "analysis_score": 85,
                "ai_suggestions": "{}",
                "analyzed_at": "2026-01-01T00:00:00Z",
            }
        ],
        "interview_sessions": [
            {
                "id": 40,
                "user_id": owner_a,
                "interview_type": "Technical",
                "target_role": "Backend",
                "difficulty": "Medium",
                "status": "in_progress",
                "started_at": "2026-01-01T00:00:00Z",
            }
        ],
        "interview_questions": [{"id": 41, "session_id": 40, "question_text": "Explain CAP?", "sequence_no": 1}],
        "interview_answers": [],
        "interview_reports": [
            {
                "id": 50,
                "session_id": 40,
                "overall_score": 84,
                "strengths": "[]",
                "weaknesses": "[]",
                "recommendations": "{}",
            }
        ],
        "notifications": [
            {"id": 60, "user_id": owner_a, "title": "Alert", "message": "Hi", "is_read": False}
        ],
        "security_audit_logs": [],
    }
    fake_db = FakeSupabase(tables)

    for target in (resume_api, resume_service, projects_api, linkedin_api, report_service, interview_service, notifications_api, audit_service):
        monkeypatch.setattr(target, "supabase", fake_db)

    client = TestClient(app)
    headers_a = {"Authorization": f"Bearer {_token_for(owner_a, 'a@example.com')}"}
    headers_b = {"Authorization": f"Bearer {_token_for(other_b, 'b@example.com')}"}

    # 1. Resume
    assert client.get("/resume/analyses/10", headers=headers_a).status_code == 200
    assert client.get("/resume/analyses/10", headers=headers_b).status_code == 404
    assert client.delete("/resume/10", headers=headers_b).status_code == 404

    # 2. Project
    assert client.get("/projects/20", headers=headers_a).status_code == 200
    assert client.get("/projects/20", headers=headers_b).status_code == 404

    # 3. LinkedIn
    assert client.get("/linkedin/analyses/30", headers=headers_a).status_code == 200
    assert client.get("/linkedin/analyses/30", headers=headers_b).status_code == 404

    # 4. Report
    assert client.get("/reports/50", headers=headers_a).status_code == 200
    assert client.get("/reports/50", headers=headers_b).status_code == 404
    assert client.get("/reports/50/pdf", headers=headers_b).status_code == 404

    # 5. Interview
    assert client.get("/interview/40", headers=headers_a).status_code == 200
    assert client.get("/interview/40", headers=headers_b).status_code == 404
    assert client.post("/interview/answer", headers=headers_b, json={"session_id": 40, "question_id": 41, "answer_text": "hi"}).status_code == 404
    assert client.post("/interview/40/finish", headers=headers_b).status_code == 404

    # 6. Notification
    assert client.patch("/notifications/60/read", headers=headers_b).status_code == 404
    assert client.patch("/notifications/60/read", headers=headers_a).status_code == 200
    assert tables["notifications"][0]["is_read"] is True


def test_private_resume_storage_uses_signed_urls_not_public_urls(monkeypatch):
    import app.api.resume as resume_api

    fake_db = FakeSupabase(
        {
            "resume_analysis": [
                {
                    "id": 99,
                    "user_id": "owner-1",
                    "resume_file_url": "owner-1/file.pdf",
                    "ats_score": 90,
                    "ai_feedback": "{}",
                }
            ]
        }
    )
    monkeypatch.setattr(resume_service, "supabase", fake_db)
    monkeypatch.setattr(resume_api, "supabase", fake_db)

    stored_path = resume_service.upload_to_supabase_storage(b"%PDF-1.4 data", "cv.pdf", "owner-1")
    assert stored_path is not None
    assert stored_path.startswith("owner-1/")
    assert fake_db.bucket.public_url_called is False

    client = TestClient(app)
    res = client.get(
        "/resume/analyses/99",
        headers={"Authorization": f"Bearer {_token_for('owner-1', 'o@example.com')}"},
    )
    assert res.status_code == 200
    assert res.json()["signed_url"].startswith("https://signed.example.com/owner-1/file.pdf")


def test_database_docs_migrations_and_seed_requirements():
    db_readme = (REPO_ROOT / "database" / "README.md").read_text(encoding="utf-8")
    root_readme = (REPO_ROOT / "README.md").read_text(encoding="utf-8").split("## Database Setup")[1]
    for text in (db_readme, root_readme):
        positions = [text.index(name) for name in ("schema.sql", "migrations", "rls.sql", "indexes.sql", "seed.sql")]
        assert positions == sorted(positions)

    mig = (REPO_ROOT / "database" / "migrations" / "20261204_01_batch2_schema_and_storage.sql").read_text(encoding="utf-8")
    for required in (
        "SET TIME ZONE 'UTC'",
        "plan JSONB",
        "CHECK (status IN ('active', 'archived'))",
        "confidence_score",
        "prevent_interview_report_update",
        "('resumes', 'resumes', FALSE)",
        "('reports', 'reports', FALSE)",
        "idx_resume_analysis_user_uploaded_desc",
        "idx_linkedin_analysis_user_analyzed_desc",
        "idx_projects_user_created_desc",
        "idx_notifications_user_created_desc",
    ):
        assert required in mig
    schema = (REPO_ROOT / "database" / "schema.sql").read_text(encoding="utf-8")
    assert "CREATE TABLE public.roadmaps" not in schema
    assert "CREATE TABLE public.roadmap_milestones" not in schema
    roadmap_removal = (
        REPO_ROOT / "database" / "migrations" / "20261204212603_remove_roadmap_module.sql"
    ).read_text(encoding="utf-8")
    assert "DROP TABLE IF EXISTS public.roadmap_milestones" in roadmap_removal
    assert "DROP TABLE IF EXISTS public.roadmaps" in roadmap_removal

    seed = (REPO_ROOT / "database" / "seed.sql").read_text(encoding="utf-8")
    # Count topic tuples per subject
    topics_block = seed.split("-- SUBJECT TOPICS")[1].split("-- SUBJECT QUESTIONS")[0]
    subject_counts: dict[str, int] = {}
    for subj, _topic in re.findall(r"\('([^']+)',\s*'([^']+)'\)", topics_block):
        subject_counts[subj] = subject_counts.get(subj, 0) + 1
    assert len(subject_counts) == 8
    assert all(count >= 15 for count in subject_counts.values()), subject_counts

    # Count domain practice questions per domain
    dq_block = seed.split("-- DOMAIN PRACTICE QUESTIONS")[1]
    domain_counts: dict[str, int] = {}
    for dom in re.findall(r"\('([^']+)',\s*'[^']+',\s*'[^']+',\s*'[^']+',\s*'(?:Easy|Medium|Hard)'\)", dq_block):
        domain_counts[dom] = domain_counts.get(dom, 0) + 1
    assert len(domain_counts) >= 8
    assert len(domain_counts) == 12
    assert all(count >= 30 for count in domain_counts.values()), domain_counts
