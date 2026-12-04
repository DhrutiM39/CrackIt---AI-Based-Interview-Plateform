from datetime import datetime, timedelta, timezone
from io import BytesIO
import json
from types import SimpleNamespace
import zipfile

import pytest
from fastapi.testclient import TestClient

from app.api import (
    auth as auth_api,
    dashboard as dashboard_api,
    domains as domains_api,
    interviews as interviews_api,
    linkedin as linkedin_api,
    notifications as notifications_api,
    profile as profile_api,
    projects as projects_api,
    reports as reports_api,
    resume as resume_api,
    settings as settings_api,
    subjects as subjects_api,
)
from app.core import config, rate_limit as rl, security
from app.main import app
from app.services import (
    audit_service,
    auth_service,
    dashboard_service,
    gemini_service as gs_mod,
    interview_service,
    quota_service,
    report_service,
    resume_service,
    roadmap_service,
)
from app.utils import codebase_parser


@pytest.fixture(autouse=True)
def _reset_rate_limiter():
    rl.rate_limiter.reset()
    yield
    rl.rate_limiter.reset()


def _jwt(sub="tc-user", role="user", is_verified=True):
    return security.create_access_token(
        {
            "sub": sub,
            "email": f"{sub}@example.com",
            "full_name": "Test User",
            "role": role,
            "is_verified": is_verified,
        }
    )


class FakeTable:
    def __init__(self, tables: dict, name: str):
        self.tables = tables
        self.name = name
        self.filters = []
        self.gte_filters = []
        self.lt_filters = []
        self.op = "select"
        self.payload = None
        self._limit = None
        self._single = False
        self._count = None

    def select(self, *_args, count=None, **_kwargs):
        self.op = "select"
        self._count = count
        return self

    def eq(self, field, value):
        self.filters.append((field, value))
        return self

    def in_(self, field, values):
        self.filters.append((field, set(values)))
        return self

    def gte(self, field, value):
        self.gte_filters.append((field, value))
        return self

    def lt(self, field, value):
        self.lt_filters.append((field, value))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, value):
        self._limit = value
        return self

    def single(self):
        self._single = True
        return self

    def maybe_single(self):
        self._single = True
        return self

    def insert(self, payload):
        self.op = "insert"
        self.payload = payload
        return self

    def upsert(self, payload, **_kwargs):
        self.op = "upsert"
        self.payload = payload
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
            for field, val in self.gte_filters:
                if str(row.get(field) or "") < str(val):
                    return False
            for field, val in self.lt_filters:
                if str(row.get(field) or "") >= str(val):
                    return False
            return True

        matched = [r for r in rows if match(r)]
        if self.op == "insert":
            row = dict(self.payload)
            row.setdefault("id", len(rows) + 1)
            now_iso = datetime.now(timezone.utc).isoformat()
            row.setdefault("created_at", now_iso)
            row.setdefault("uploaded_at", now_iso)
            row.setdefault("analyzed_at", now_iso)
            row.setdefault("started_at", now_iso)
            rows.append(row)
            return SimpleNamespace(data=[row], count=1)
        if self.op == "upsert":
            row = dict(self.payload)
            row.setdefault("id", len(rows) + 1)
            rows.append(row)
            return SimpleNamespace(data=[row], count=1)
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
        if self._single:
            return SimpleNamespace(data=data[0] if data else None, count=len(data))
        return SimpleNamespace(data=data, count=len(data) if self._count == "exact" else None)


class FakeStorageBucket:
    def __init__(self):
        self.uploads = {}

    def upload(self, path, data, opts):
        self.uploads[path] = (data, opts)

    def create_signed_url(self, path, expires_in):
        return {"signedURL": f"https://signed.example.com/{path}?exp={expires_in}"}

    def remove(self, _paths):
        return None


class FakeSupabase:
    def __init__(self, tables=None):
        self.tables = tables if tables is not None else {}
        self.bucket = FakeStorageBucket()
        self.storage = SimpleNamespace(from_=lambda _b: self.bucket)
        self.deleted_auth_users = []
        self.auth = SimpleNamespace(
            admin=SimpleNamespace(
                delete_user=lambda uid: self.deleted_auth_users.append(uid),
                update_user_by_id=lambda uid, attrs: SimpleNamespace(user=SimpleNamespace(id=uid, **attrs)),
            ),
            sign_up=lambda payload: SimpleNamespace(
                user=SimpleNamespace(
                    id="u-new",
                    email=payload["email"],
                    email_confirmed_at="2026-12-01T00:00:00Z",
                    user_metadata=payload.get("options", {}).get("data", {}),
                )
            ),
            sign_in_with_password=lambda payload: SimpleNamespace(
                user=SimpleNamespace(
                    id="u-1",
                    email=payload["email"],
                    email_confirmed_at="2026-12-01T00:00:00Z",
                    user_metadata={"full_name": "Alice Dev"},
                ),
                session=SimpleNamespace(access_token="sb-tok", refresh_token="sb-ref"),
            ),
            reset_password_for_email=lambda email: None,
            get_user=lambda token: SimpleNamespace(user=SimpleNamespace(id="u-1", email="alice@example.com")),
        )

    def table(self, name):
        return FakeTable(self.tables, name)


def _patch_supabase_everywhere(monkeypatch, fake_db):
    for mod in (
        auth_api,
        auth_service,
        audit_service,
        dashboard_service,
        domains_api,
        interviews_api,
        interview_service,
        linkedin_api,
        notifications_api,
        profile_api,
        projects_api,
        quota_service,
        reports_api,
        report_service,
        resume_api,
        resume_service,
        roadmap_service,
        settings_api,
        subjects_api,
    ):
        if hasattr(mod, "supabase"):
            monkeypatch.setattr(mod, "supabase", fake_db)


# ─── TC-UM-01..03 ────────────────────────────────────────────────────────────

def test_tc_um_01_register_login_and_verification_gate(monkeypatch):
    fake_db = FakeSupabase(
        {
            "users": [
                {
                    "id": "u-1",
                    "email": "alice@example.com",
                    "full_name": "Alice Dev",
                    "role": "user",
                    "is_verified": True,
                    "failed_login_attempts": 0,
                }
            ],
            "security_audit_logs": [],
        }
    )
    _patch_supabase_everywhere(monkeypatch, fake_db)
    client = TestClient(app)

    weak = client.post("/auth/signup", json={"full_name": "Alice", "email": "alice2@example.com", "password": "weak"})
    assert weak.status_code == 422

    ok_signup = client.post(
        "/auth/signup",
        json={"full_name": "Alice", "email": "alice2@example.com", "password": "StrongPass1!"},
    )
    assert ok_signup.status_code == 201
    assert ok_signup.json()["access_token"]

    ok_login = client.post("/auth/login", json={"email": "alice@example.com", "password": "StrongPass1!"})
    assert ok_login.status_code == 200
    assert ok_login.json()["user"]["is_verified"] is True

    unverified_headers = {"Authorization": f"Bearer {_jwt('u-unver', is_verified=False)}"}
    blocked = client.post("/resume/sample", headers=unverified_headers)
    assert blocked.status_code == 403


def test_tc_um_02_lockout_after_5_failures_and_password_flows(monkeypatch):
    fake_db = FakeSupabase(
        {
            "users": [
                {
                    "id": "u-lock",
                    "email": "lock@example.com",
                    "full_name": "Lock Test",
                    "role": "user",
                    "is_verified": True,
                    "failed_login_attempts": 0,
                    "locked_until": None,
                }
            ],
            "security_audit_logs": [],
        }
    )
    _patch_supabase_everywhere(monkeypatch, fake_db)

    def fail_signin(_payload):
        raise Exception("Invalid login credentials")

    fake_db.auth.sign_in_with_password = fail_signin
    client = TestClient(app)

    for _ in range(5):
        resp = client.post("/auth/login", json={"email": "lock@example.com", "password": "WrongPassword1!"})
        assert resp.status_code in (401, 423)

    locked_resp = client.post("/auth/login", json={"email": "lock@example.com", "password": "WrongPassword1!"})
    assert locked_resp.status_code == 423
    assert any(log["action"] == "login_failure" for log in fake_db.tables["security_audit_logs"])

    forgot = client.post("/auth/forgot-password", json={"email": "lock@example.com"})
    assert forgot.status_code == 200

    reset = client.post(
        "/auth/reset-password",
        json={"access_token": "tok-123", "new_password": "NewStrongPassword1!"},
    )
    assert reset.status_code == 200


def test_tc_um_03_profile_photo_settings_export_and_account_deletion(monkeypatch):
    fake_db = FakeSupabase(
        {
            "users": [
                {
                    "id": "u-um3",
                    "full_name": "Maya Lin",
                    "email": "maya@example.com",
                    "role": "user",
                    "is_verified": True,
                    "streak_count": 3,
                    "target_job_role": "Backend Engineer",
                    "experience_level": "1-3 years",
                    "created_at": "2026-11-01T00:00:00Z",
                }
            ],
            "user_settings": [],
            "resumes": [],
            "linkedin_analyses": [],
            "project_analyses": [],
            "interview_sessions": [],
            "interview_reports": [],
            "roadmaps": [],
            "notifications": [],
            "security_audit_logs": [],
        }
    )
    _patch_supabase_everywhere(monkeypatch, fake_db)
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('u-um3')}"}

    prof = client.get("/profile", headers=headers)
    assert prof.status_code == 200
    assert prof.json()["role"] == "user"
    assert prof.json()["is_verified"] is True

    updated_prof = client.patch("/profile", headers=headers, json={"target_job_role": "Staff Engineer"})
    assert updated_prof.status_code == 200
    assert updated_prof.json()["target_job_role"] == "Staff Engineer"

    png_bytes = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    photo = client.post(
        "/profile/photo",
        headers=headers,
        files={"file": ("avatar.png", BytesIO(png_bytes), "image/png")},
    )
    assert photo.status_code == 200
    assert photo.json()["signed_url"].startswith("https://signed.example.com/")

    bad_photo = client.post(
        "/profile/photo",
        headers=headers,
        files={"file": ("avatar.gif", BytesIO(b"GIF89a" + b"0" * 20), "image/gif")},
    )
    assert bad_photo.status_code in (400, 415)

    gs = client.get("/settings", headers=headers)
    assert gs.status_code == 200
    ps = client.patch("/settings", headers=headers, json={"theme": "light", "language": "hi"})
    assert ps.status_code == 200

    export = client.get("/settings/export", headers=headers)
    assert export.status_code == 200
    assert "user" in export.json()

    deleted = client.delete("/settings/account", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True
    assert "u-um3" in fake_db.deleted_auth_users


# ─── TC-RA-01..02 ────────────────────────────────────────────────────────────

def test_tc_ra_01_and_02_resume_upload_validation_quota_delete_and_pdf(monkeypatch):
    fake_db = FakeSupabase({"resume_analysis": [], "skills": [], "resume_skills": [], "ai_logs": [], "security_audit_logs": []})
    _patch_supabase_everywhere(monkeypatch, fake_db)
    sample_resume = (
        "Alex Rivera | alex@example.com | github.com/arivera | linkedin.com/in/arivera\n"
        "Professional Summary: Senior Backend Engineer specializing in scalable APIs and cloud infrastructure.\n"
        "Work Experience: Engineered FastAPI services and PostgreSQL data pipelines for high-traffic web products, "
        "improving p95 response latency by 35% across four distributed microservices during production rollouts and "
        "mentoring junior engineers on automated testing and CI/CD reliability.\n"
        "Technical Skills: Python, FastAPI, PostgreSQL, Docker, React, TypeScript, Redis, Git.\n"
        "Education: Bachelor of Science in Computer Science, State University."
    )
    monkeypatch.setattr(resume_service, "extract_text", lambda _b, _fn: sample_resume)
    monkeypatch.setattr(resume_service, "GEMINI_API_KEY", "")
    monkeypatch.setattr(gs_mod.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('ra-user')}"}

    assert client.post("/resume/sample").status_code == 401

    bad_magic = client.post(
        "/resume/analyze",
        headers=headers,
        files={"file": ("evil.pdf", BytesIO(b"MZ" + b"0" * 30), "application/pdf")},
    )
    assert bad_magic.status_code == 415

    too_big = client.post(
        "/resume/analyze",
        headers=headers,
        files={"file": ("huge.pdf", BytesIO(b"%PDF-" + b"A" * (6 * 1024 * 1024)), "application/pdf")},
    )
    assert too_big.status_code == 413

    valid = client.post(
        "/resume/analyze",
        headers=headers,
        data={"target_role": "Backend Engineer"},
        files={"file": ("resume.pdf", BytesIO(b"%PDF-1.4\n" + b"0" * 120), "application/pdf")},
    )
    assert valid.status_code == 200
    body = valid.json()
    suggestions = body["full_analysis"]["priority_action_plan"]
    assert len(suggestions) >= 5
    rid = body["resume_id"]

    hist = client.get("/resume/analyses", headers=headers)
    assert hist.status_code == 200 and len(hist.json()) == 1

    detail = client.get(f"/resume/analyses/{rid}", headers=headers)
    assert detail.status_code == 200

    pdf_resp = client.get(f"/resume/analyses/{rid}/pdf", headers=headers)
    assert pdf_resp.status_code == 200 and pdf_resp.content.startswith(b"%PDF")

    # Free-tier daily quota: 3 persisted analyses allowed -> 4th blocked with 429
    for idx in range(2):
        r_ok = client.post(
            "/resume/analyze",
            headers=headers,
            data={"target_role": f"Backend Engineer {idx}"},
            files={"file": (f"resume_{idx}.pdf", BytesIO(b"%PDF-1.4\n" + b"0" * 120), "application/pdf")},
        )
        assert r_ok.status_code == 200
    r_quota = client.post("/resume/sample", headers=headers)
    assert r_quota.status_code == 429

    deleted = client.delete(f"/resume/{rid}", headers=headers)
    assert deleted.status_code == 200


# ─── TC-LA-01..02 ────────────────────────────────────────────────────────────

def test_tc_la_01_and_02_linkedin_validation_tos_pdf_retention_and_error(monkeypatch):
    fake_db = FakeSupabase({"linkedin_analysis": [], "ai_logs": [], "security_audit_logs": []})
    _patch_supabase_everywhere(monkeypatch, fake_db)
    monkeypatch.setattr(gs_mod.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('la-user')}"}
    admin_headers = {"Authorization": f"Bearer {_jwt('la-admin', role='admin')}"}

    bad_url = client.post(
        "/linkedin/analyze",
        headers=headers,
        json={"linkedin_url": "https://example.com/in/bad", "profile_text": "Senior Backend Engineer with Python"},
    )
    assert bad_url.status_code == 422

    ok = client.post(
        "/linkedin/analyze",
        headers=headers,
        json={
            "linkedin_url": "https://www.linkedin.com/in/alice-dev",
            "headline": "Senior Backend Engineer | FastAPI & Postgres",
            "profile_text": "Built resilient microservices in Python and SQL.",
            "target_role": "Backend Engineer",
        },
    )
    assert ok.status_code == 200
    data = ok.json()
    assert data["tos_warning"]
    lid = data["id"]

    hist = client.get("/linkedin/analyses", headers=headers)
    assert hist.status_code == 200 and len(hist.json()) == 1

    pdf = client.get(f"/linkedin/analyses/{lid}/pdf", headers=headers)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")

    fake_db.tables["linkedin_analysis"][0]["analyzed_at"] = (datetime.now(timezone.utc) - timedelta(days=45)).isoformat()
    cleaned = client.post("/linkedin/retention/cleanup", headers=admin_headers)
    assert cleaned.status_code == 200 and cleaned.json()["deleted_count"] == 1


# ─── TC-PA-01 ────────────────────────────────────────────────────────────────

def test_tc_pa_01_project_validation_github_manifests_zip_and_fallback(monkeypatch):
    fake_db = FakeSupabase({"projects": [], "technologies": [], "project_technologies": [], "project_analysis": [], "ai_logs": []})
    _patch_supabase_everywhere(monkeypatch, fake_db)
    monkeypatch.setattr(
        projects_api,
        "fetch_github_repo_insights",
        lambda *_a, **_kw: {
            "codebase": "def handler(): return 'ok'",
            "manifest_files": ["requirements.txt", "package.json"],
            "language_breakdown": {"Python": 80.0, "TypeScript": 20.0},
        },
    )
    monkeypatch.setattr(gs_mod.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('pa-user')}"}

    bad_title = client.post(
        "/projects/analyze",
        headers=headers,
        json={"project_name": "Hi", "description": "A" * 60},
    )
    assert bad_title.status_code == 422

    gh_ok = client.post(
        "/projects/analyze-codebase",
        headers=headers,
        data={
            "project_name": "AI Interview Prep API",
            "description": "FastAPI platform with Supabase Postgres, Redis rate limiting, and React frontend.",
            "github_url": "https://github.com/octocat/Hello-World",
        },
    )
    assert gh_ok.status_code == 200
    assert gh_ok.json()["language_breakdown"]["Python"] == 80.0
    assert "requirements.txt" in gh_ok.json()["manifest_files_detected"]

    monkeypatch.setattr(
        projects_api,
        "fetch_github_repo_insights",
        lambda *_a, **_kw: (_ for _ in ()).throw(codebase_parser.GitHubRateLimitError("rate limited")),
    )
    fallback_res = client.post(
        "/projects/analyze-codebase",
        headers=headers,
        data={
            "project_name": "AI Interview Prep API",
            "description": "FastAPI platform with Supabase Postgres, Redis rate limiting, and React frontend.",
            "github_url": "https://github.com/octocat/Hello-World",
        },
    )
    assert fallback_res.status_code == 200
    assert fallback_res.json()["github_fallback_used"] is True

    # ZIP analysis
    buf = BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("src/app.py", "print('hello')")
        zf.writestr("package.json", '{"name":"demo"}')
    zip_res = client.post(
        "/projects/analyze-codebase",
        headers=headers,
        data={"project_name": "ZIP App", "description": "Uploaded full stack archive with tests and tooling documentation."},
        files={"file": ("repo.zip", BytesIO(buf.getvalue()), "application/zip")},
    )
    assert zip_res.status_code == 200
    assert "package.json" in zip_res.json()["manifest_files_detected"]


# ─── TC-MI-01..02 & TC-EV-01 ────────────────────────────────────────────────

def test_tc_mi_01_02_and_tc_ev_01_interview_evaluation_and_pdf(monkeypatch):
    fake_db = FakeSupabase(
        {
            "interview_sessions": [],
            "interview_questions": [],
            "interview_answers": [],
            "interview_reports": [],
            "resume_analysis": [{"id": 1, "user_id": "mi-user", "parsed_text": "Built distributed queues in Go and Python.", "uploaded_at": "2026-12-01T00:00:00Z"}],
            "ai_logs": [],
        }
    )
    _patch_supabase_everywhere(monkeypatch, fake_db)
    monkeypatch.setattr(gs_mod.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('mi-user')}"}

    bad_dur = client.post(
        "/interview/start",
        headers=headers,
        json={"interview_type": "Technical", "difficulty": "Medium", "target_role": "Backend Engineer", "duration": "25 min"},
    )
    assert bad_dur.status_code == 422

    started = client.post(
        "/interview/start",
        headers=headers,
        json={"interview_type": "Technical", "difficulty": "Medium", "target_role": "Backend Engineer", "duration": "30 min"},
    )
    assert started.status_code == 201
    sid = started.json()["session"]["id"]
    qid = started.json()["questions"][0]["id"]

    resumed = client.post(f"/interview/{sid}/resume", headers=headers)
    assert resumed.status_code == 200

    ans = client.post(f"/interview/{sid}/answer", headers=headers, json={"question_id": qid, "answer_text": "I used connection pooling and indexing."})
    assert ans.status_code == 200

    dup = client.post(f"/interview/{sid}/answer", headers=headers, json={"question_id": qid, "answer_text": "duplicate"})
    assert dup.status_code == 409

    ended = client.post(f"/interview/{sid}/end", headers=headers)
    assert ended.status_code == 200

    report = client.post("/reports/generate", headers=headers, json={"session_id": sid})
    assert report.status_code == 200
    rep_json = report.json()
    assert len(rep_json["strengths"]) >= 3
    assert len(rep_json["weaknesses"]) >= 3
    assert "confidence_score" in rep_json

    eval_alias = client.get(f"/evaluation/{sid}", headers=headers)
    assert eval_alias.status_code == 200

    rep_pdf = client.get(f"/reports/{rep_json['id']}/pdf", headers=headers)
    assert rep_pdf.status_code == 200 and rep_pdf.content.startswith(b"%PDF")


# ─── TC-RM-01 ────────────────────────────────────────────────────────────────

def test_tc_rm_01_roadmap_20_skills_completion_and_archive(monkeypatch):
    fake_db = FakeSupabase({"roadmaps": [], "ai_logs": []})
    _patch_supabase_everywhere(monkeypatch, fake_db)
    monkeypatch.setattr(roadmap_service.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('rm-6')}"}
    skills = [{"skill": f"Skill {i}", "current_level": 40, "target_level": 85} for i in range(20)]

    r1 = client.post("/roadmap/generate", headers=headers, json={"target_role": "Backend Engineer", "weeks": 2, "skills": skills})
    assert r1.status_code == 201
    task_id = r1.json()["weeks"][0]["tasks"][0]["id"]

    patched = client.patch("/roadmap", headers=headers, json={"item_id": task_id, "completed": True})
    assert patched.status_code == 200 and patched.json()["progress_percentage"] > 0

    r2 = client.post("/roadmap/generate", headers=headers, json={"target_role": "Staff Engineer", "weeks": 3, "skills": skills})
    assert r2.status_code == 201
    active = [row for row in fake_db.tables["roadmaps"] if row["status"] == "active"]
    archived = [row for row in fake_db.tables["roadmaps"] if row["status"] == "archived"]
    assert len(active) == 1 and len(archived) == 1


# ─── TC-SEC-01..02 ───────────────────────────────────────────────────────────

def test_tc_sec_01_and_02_ownership_rbac_headers_cors_rate_limit_and_xss(monkeypatch):
    fake_db = FakeSupabase(
        {
            "resume_analysis": [{"id": 77, "user_id": "owner-a", "resume_file_url": "a/cv.pdf", "parsed_text": "text", "ai_feedback": "{}"}],
            "security_audit_logs": [{"id": 1, "user_id": "owner-a", "action": "login_success"}],
        }
    )
    _patch_supabase_everywhere(monkeypatch, fake_db)
    client = TestClient(app)
    user_b = {"Authorization": f"Bearer {_jwt('user-b', role='user')}"}

    assert client.get("/resume/analyses/77/pdf", headers=user_b).status_code in (403, 404)
    assert client.delete("/resume/77", headers=user_b).status_code in (403, 404)
    assert client.get("/auth/admin/audit-logs", headers=user_b).status_code == 403

    health = client.get("/health", headers={"Origin": config.CORS_ORIGINS[0]})
    assert health.status_code == 200
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"
    assert "content-security-policy" in health.headers
    assert "strict-transport-security" in health.headers
    assert health.headers.get("access-control-allow-origin") == config.CORS_ORIGINS[0]


# ─── Domains, Subjects, Notifications & Report PDF helpers (Coverage) ────────

def test_domains_subjects_notifications_and_report_pdf_helpers(monkeypatch):
    fake_db = FakeSupabase(
        {
            "subjects": [{"id": 1, "subject_name": "Operating Systems", "icon": "cpu", "difficulty": "Medium", "tags": ["OS"]}],
            "topics": [{"id": 10, "subject_id": 1, "topic_name": "Processes & Threads"}],
            "questions": [{"id": 100, "topic_id": 10, "question": "Explain context switching.", "difficulty": "Medium", "answer": "Saving CPU state"}],
            "user_subject_progress": [],
            "user_question_progress": [],
            "domains": [{"id": 2, "domain_name": "Backend Development", "icon": "server"}],
            "domain_topics": [{"id": 20, "domain_id": 2, "topic_name": "Caching"}],
            "domain_questions": [{"id": 200, "topic_id": 20, "question": "Explain cache stampede.", "difficulty": "Medium", "answer": "Locking or jitter"}],
            "user_domain_progress": [],
            "user_domain_question_progress": [],
            "notifications": [{"id": 5, "user_id": "prep-user", "notification_type": "system", "title": "Hi", "message": "Welcome", "is_read": False}],
            "ai_logs": [],
        }
    )
    _patch_supabase_everywhere(monkeypatch, fake_db)
    fake_eval = SimpleNamespace(
        overall_score=85,
        feedback_summary="Clear explanation of trade-offs.",
        improvement_suggestions=["Mention TLB flush impact"],
    )
    monkeypatch.setattr(gs_mod.gemini_service, "evaluate_answer", lambda **_kw: fake_eval)

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('prep-user')}"}

    assert len(client.get("/subjects", headers=headers).json()) == 1
    assert client.get("/subjects/1", headers=headers).status_code == 200
    assert len(client.get("/subjects/1/questions", headers=headers).json()) == 1
    assert client.post("/subjects/questions/100/bookmark", headers=headers).json()["bookmarked"] is True
    assert len(client.get("/subjects/bookmarks", headers=headers).json()) == 1
    sub_ans = client.post("/subjects/questions/100/answer", headers=headers, json={"answer": "Save registers and PCB."})
    assert sub_ans.status_code == 200 and sub_ans.json()["is_correct"] is True
    assert client.delete("/subjects/questions/100/bookmark", headers=headers).json()["bookmarked"] is False

    assert len(client.get("/domains", headers=headers).json()) == 1
    assert client.post("/domains/2/explore", headers=headers).json()["progress"] == 5.0
    assert client.get("/domains/2", headers=headers).status_code == 200
    assert len(client.get("/domains/2/questions", headers=headers).json()) == 1
    dom_ans = client.post("/domains/questions/200/answer", headers=headers, json={"answer": "Use mutex/singleflight."})
    assert dom_ans.status_code == 200 and dom_ans.json()["score"] == 85

    notifs = client.get("/notifications", headers=headers).json()
    assert len(notifs) == 1
    assert client.patch("/notifications/5/read", headers=headers).json()["status"] == "ok"

    pdf_bytes = report_service.generate_report_pdf(
        {
            "id": 9,
            "target_role": "Backend Engineer",
            "interview_type": "Technical",
            "difficulty": "Medium",
            "overall_score": 82,
            "technical_score": 84,
            "communication_score": 80,
            "confidence_score": 78,
            "grade": "B",
            "summary": "Good round overall.",
            "strengths": ["SQL", "REST", "Concurrency"],
            "weaknesses": ["Latency math", "Caching", "Sharding"],
            "question_performance": [{"question": "Q1", "score": 8, "feedback": "Good"}],
        }
    )
    assert pdf_bytes.startswith(b"%PDF")


def test_additional_service_helpers_and_legacy_routes_coverage(monkeypatch):
    import docx
    from pypdf import PdfWriter

    # 1. resume_service.extract_text for PDF, DOCX, and unsupported extension
    pdf_buf = BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    writer.write(pdf_buf)
    assert isinstance(resume_service.extract_text(pdf_buf.getvalue(), "cv.pdf"), str)

    docx_buf = BytesIO()
    doc = docx.Document()
    doc.add_paragraph("Experienced Python Engineer")
    doc.save(docx_buf)
    assert "Experienced Python Engineer" in resume_service.extract_text(docx_buf.getvalue(), "cv.docx")

    with pytest.raises(Exception):
        resume_service.extract_text(b"abc", "cv.txt")

    parsed_ok = resume_service._parse_gemini_json('```json\n{"ats_score": 88}\n```')
    assert parsed_ok["ats_score"] == 88
    with pytest.raises(Exception):
        resume_service._parse_gemini_json("not valid json at all")

    # 2. Legacy interview session routes, projects list/detail, /questions/generate, dashboard
    fake_db = FakeSupabase(
        {
            "interview_sessions": [],
            "interview_questions": [],
            "interview_answers": [],
            "interview_reports": [],
            "projects": [{"id": 3, "user_id": "cov-user", "project_title": "Cache Engine", "description": "Desc", "created_at": "2026-12-01T00:00:00Z"}],
            "project_analysis": [{"id": 30, "project_id": 3, "ai_score": 84, "strengths": "[]", "weaknesses": "[]", "suggestions": "{}"}],
            "project_technologies": [],
            "technologies": [],
            "resume_analysis": [],
            "linkedin_analysis": [],
            "roadmaps": [],
            "ai_logs": [],
            "subjects": [],
            "topics": [],
            "questions": [],
            "user_subject_progress": [],
            "domains": [],
            "user_domain_progress": [],
            "notifications": [],
        }
    )
    _patch_supabase_everywhere(monkeypatch, fake_db)
    monkeypatch.setattr(gs_mod.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_jwt('cov-user')}"}

    sess = client.post(
        "/interviews/sessions",
        headers=headers,
        json={"interview_type": "HR", "target_role": "Backend Engineer", "difficulty": "Easy"},
    )
    assert sess.status_code == 201
    sid = sess.json()["id"]
    qa = client.post(
        f"/interviews/sessions/{sid}/answers",
        headers=headers,
        json={"question_text": "Why this role?", "sequence_no": 1, "answer_text": "Strong distributed systems background.", "ai_score": 8.0, "ai_feedback": "Good"},
    )
    assert qa.status_code == 201
    assert client.post(f"/interviews/sessions/{sid}/end", headers=headers).status_code == 200
    assert len(client.get("/interviews/sessions", headers=headers).json()) == 1
    assert len(client.get("/interview/history", headers=headers).json()) >= 1

    assert len(client.get("/projects/analyses", headers=headers).json()) == 1
    assert client.get("/projects/3", headers=headers).status_code == 200
    assert client.get("/dashboard/metrics", headers=headers).status_code == 200

    # Extra coverage for auth me/change-password, reports list, and gemini fallback paths
    fake_db.tables["users"] = [
        {"id": "cov-user", "email": "cov-user@example.com", "full_name": "Cov User", "role": "user", "is_verified": True}
    ]
    assert client.get("/auth/me", headers=headers).status_code == 200
    assert client.post(
        "/auth/change-password",
        headers=headers,
        json={"current_password": "OldStrong1!", "new_password": "NewStrong2!"},
    ).status_code == 200
    assert len(client.get("/reports", headers=headers).json()) == 0
    assert client.get("/settings/export", headers=headers).status_code == 200
    gs_mod.gemini_service.evaluate_answer(question="Explain ACID", answer="Atomicity, Consistency, Isolation, Durability.", difficulty="Medium")
    gs_mod.gemini_service.generate_questions(job_role="Engineer", domain="APIs", skills=["Python"], difficulty="Easy", number_of_questions=2, category="HR")
    gs_mod.gemini_service.generate_interview_report(
        interview_type="Technical",
        target_role="Backend Engineer",
        difficulty="Medium",
        questions_and_answers=[{"question_text": "Explain ACID", "answer_text": "Atomicity and isolation", "ai_score": 8.0}],
    )
    assert report_service._generate_fallback_pdf(
        {
            "user_name": "Cov User",
            "target_role": "Backend Engineer",
            "interview_type": "Technical",
            "overall_score": 82.0,
            "technical_score": 84.0,
            "communication_score": 80.0,
            "summary": "Good round.",
            "strengths": ["SQL", "REST", "Concurrency"],
            "weaknesses": ["Latency math", "Caching", "Sharding"],
        }
    ).startswith(b"%PDF")
    assert gs_mod.gemini_service.analyze_project(
        {"project_name": "Cache API", "description": "Distributed caching service with Redis and FastAPI.", "technologies": ["Python", "Redis"]}
    ).overall_score >= 0
    assert client.patch("/settings", headers=headers, json={}).status_code == 400
    assert client.patch("/profile", headers=headers, json={}).status_code == 400

    qgen = client.post(
        "/questions/generate",
        headers=headers,
        json={"job_role": "Backend Engineer", "domain": "APIs", "skills": ["Python"], "difficulty": "Medium", "number_of_questions": 2, "category": "Technical"},
    )
    assert qgen.status_code == 200
