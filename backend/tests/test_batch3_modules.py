from datetime import datetime, timedelta, timezone
from io import BytesIO
import json
from types import SimpleNamespace
import zipfile

import pytest
from fastapi.testclient import TestClient

from app.core import config, rate_limit as rl, security
from app.main import app
from app.schemas.resume import ResumeAnalysisDetail
from app.services import (
    audit_service,
    dashboard_service,
    gemini_service as gs_mod,
    interview_service,
    report_service,
    resume_service,
    roadmap_service,
)
from app.utils import codebase_parser


@pytest.fixture(autouse=True)
def _reset_limiter():
    rl.rate_limiter.reset()
    yield
    rl.rate_limiter.reset()


def _token(sub="b3-user", role="user", is_verified=True):
    return security.create_access_token(
        {"sub": sub, "email": f"{sub}@example.com", "full_name": "Batch Three", "role": role, "is_verified": is_verified}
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
            row.setdefault("created_at", datetime.now(timezone.utc).isoformat())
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
        self.auth = SimpleNamespace(admin=SimpleNamespace(delete_user=lambda uid: self.deleted_auth_users.append(uid)))

    def table(self, name):
        return FakeTable(self.tables, name)


# ─── Item 1: Roadmap (M9) ────────────────────────────────────────────────────

def test_roadmap_requires_20_skills_generates_archives_and_tracks_completion(monkeypatch):
    fake_db = FakeSupabase({"roadmaps": [], "ai_logs": []})
    monkeypatch.setattr(roadmap_service, "supabase", fake_db)
    monkeypatch.setattr(roadmap_service.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token('rm-user')}"}

    too_few = client.post(
        "/roadmap/generate",
        headers=headers,
        json={"target_role": "Backend Engineer", "weeks": 2, "skills": [{"skill": "Python", "current_level": 60}]},
    )
    assert too_few.status_code == 422

    skills_20 = [{"skill": f"Skill {i}", "current_level": 30 + (i % 50), "target_level": 85} for i in range(20)]
    r1 = client.post("/roadmap/generate", headers=headers, json={"target_role": "Backend Engineer", "weeks": 2, "skills": skills_20})
    assert r1.status_code == 201
    p1 = r1.json()
    assert len(p1["skill_gaps"]) == 20
    assert p1["status"] == "active"
    assert p1["fallback_used"] is True
    first_task_id = p1["weeks"][0]["tasks"][0]["id"]

    # Toggle per-item completion + edit title
    patched = client.patch("/roadmap", headers=headers, json={"roadmap_title": "Custom Roadmap", "item_id": first_task_id, "completed": True})
    assert patched.status_code == 200
    assert patched.json()["roadmap_title"] == "Custom Roadmap"
    assert first_task_id in patched.json()["completed_items"]
    assert patched.json()["progress_percentage"] > 0

    # Regenerate archives previous active roadmap (only one active per user)
    r2 = client.post("/roadmap/generate", headers=headers, json={"target_role": "Backend Engineer", "weeks": 3, "skills": skills_20})
    assert r2.status_code == 201
    active = [row for row in fake_db.tables["roadmaps"] if row["status"] == "active"]
    archived = [row for row in fake_db.tables["roadmaps"] if row["status"] == "archived"]
    assert len(active) == 1
    assert len(archived) == 1
    assert client.get("/roadmap", headers=headers).json()["id"] == r2.json()["id"]


# ─── Item 2: Evaluation (M8) ─────────────────────────────────────────────────

def test_evaluation_weighted_score_confidence_min3_comparison_and_alias(monkeypatch):
    fake_db = FakeSupabase(
        {
            "users": [{"id": "eval-user", "full_name": "Eval User"}],
            "interview_sessions": [
                {"id": 1, "user_id": "eval-user", "status": "completed", "interview_type": "Technical", "target_role": "SWE", "difficulty": "Medium", "started_at": "2026-01-01T10:00:00Z"},
                {"id": 2, "user_id": "eval-user", "status": "completed", "interview_type": "Technical", "target_role": "SWE", "difficulty": "Medium", "started_at": "2026-01-02T10:00:00Z"},
            ],
            "interview_questions": [{"id": 11, "session_id": 2, "question_text": "Explain ACID", "sequence_no": 1}],
            "interview_answers": [{"id": 21, "question_id": 11, "answer_text": "Atomicity Consistency Isolation Durability", "ai_score": 82, "ai_feedback": "Good"}],
            "interview_reports": [
                {"id": 100, "session_id": 1, "overall_score": 70.0, "confidence_score": 80.0, "strengths": "[]", "weaknesses": "[]", "recommendations": json.dumps({"technical_score": 70, "communication_score": 70}), "generated_at": "2026-01-01T11:00:00Z"}
            ],
            "ai_logs": [],
        }
    )
    monkeypatch.setattr(report_service, "supabase", fake_db)
    monkeypatch.setattr(interview_service, "supabase", fake_db)
    monkeypatch.setattr(report_service.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("down")))

    client = TestClient(app)
    res = client.get("/evaluation/2", headers={"Authorization": f"Bearer {_token('eval-user')}"})
    assert res.status_code == 200
    body = res.json()
    assert len(body["strengths"]) >= 3
    assert len(body["weaknesses"]) >= 3
    assert body["confidence_score"] is not None
    assert body["overall_score"] == round(0.6 * body["technical_score"] + 0.4 * body["communication_score"], 1)
    assert body["previous_comparison"]["previous_overall_score"] == 70.0
    assert body["fallback_used"] is True


# ─── Item 3: Interview durations, resume context, 24h resume, max duration, aliases ─

def test_interview_durations_resume_context_24h_resume_and_aliases(monkeypatch):
    captured = {}
    now = datetime.now(timezone.utc)
    fake_db = FakeSupabase(
        {
            "users": [{"id": "int-user", "role": "user"}],
            "resume_analysis": [{"id": 1, "user_id": "int-user", "parsed_text": "Python FastAPI PostgreSQL expert", "uploaded_at": now.isoformat()}],
            "interview_sessions": [],
            "interview_questions": [],
            "interview_answers": [],
            "ai_logs": [],
        }
    )
    monkeypatch.setattr(interview_service, "supabase", fake_db)
    monkeypatch.setattr("app.services.quota_service.supabase", fake_db)

    def fake_gen(**kwargs):
        captured["resume_context"] = kwargs.get("resume_context")
        return gs_mod.GeneratedQuestionList(
            questions=[gs_mod.GeneratedQuestion(question="Explain FastAPI?", category="Technical", difficulty="Medium", topic="FastAPI")],
            fallback_used=False,
        )

    monkeypatch.setattr(interview_service.gemini_service, "generate_questions", fake_gen)
    monkeypatch.setattr(
        interview_service.gemini_service,
        "evaluate_answer",
        lambda **_kw: gs_mod.AnswerEvaluationAI(
            overall_score=85,
            rubric=gs_mod.AnswerRubricAI(technical_correctness=85, relevance=85, completeness=85, clarity_structure=85),
            strengths=["Clear"],
            missing_points=[],
            incorrect_or_unclear_points=[],
            improvement_suggestions=[],
            improved_answer_outline=[],
            recommended_topics=[],
            feedback_summary="Strong answer",
        ),
    )

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token('int-user')}"}

    bad_dur = client.post("/interview/start", headers=headers, json={"target_role": "Backend", "duration": "20 min"})
    assert bad_dur.status_code == 422

    started = client.post("/interview/start", headers=headers, json={"target_role": "Backend", "duration": "15 min", "number_of_questions": 1})
    assert started.status_code == 201
    assert "Python FastAPI" in (captured["resume_context"] or "")
    sid = started.json()["session"]["id"]
    qid = started.json()["question"]["id"]

    # Alias /interview/{id}/answer
    ans = client.post(f"/interview/{sid}/answer", headers=headers, json={"question_id": qid, "answer_text": "FastAPI uses Pydantic and Starlette."})
    assert ans.status_code == 200

    # Alias /interview/{id}/end -> abandon then resume within 24h
    fake_db.tables["interview_sessions"][0]["status"] = "abandoned"
    resumed = client.post(f"/interview/{sid}/resume", headers=headers)
    assert resumed.status_code == 200

    ended = client.post(f"/interview/{sid}/end", headers=headers, json={"reason": "completed"})
    assert ended.status_code == 200
    assert ended.json()["status"] == "completed"

    # Server-side max duration check (> 60 min)
    fake_db.tables["interview_sessions"].append(
        {"id": 99, "user_id": "int-user", "status": "in_progress", "started_at": (now - timedelta(minutes=75)).isoformat()}
    )
    fake_db.tables["interview_questions"].append({"id": 999, "session_id": 99, "question_text": "Q?", "sequence_no": 1})
    expired = client.post("/interview/99/answer", headers=headers, json={"question_id": 999, "answer_text": "too late"})
    assert expired.status_code == 409


# ─── Item 4: LinkedIn validation, ToS warning, retention, PDF & persistence ───

def test_linkedin_validation_tos_retention_pdf_and_persistence_error(monkeypatch):
    import app.api.linkedin as linkedin_api

    now = datetime.now(timezone.utc)
    fake_db = FakeSupabase(
        {
            "linkedin_analysis": [
                {"id": 1, "user_id": "li-user", "linkedin_url": "https://linkedin.com/in/old", "analyzed_at": (now - timedelta(days=45)).isoformat()}
            ],
            "security_audit_logs": [],
            "ai_logs": [],
        }
    )
    monkeypatch.setattr(linkedin_api, "supabase", fake_db)
    monkeypatch.setattr(audit_service, "supabase", fake_db)
    monkeypatch.setattr(linkedin_api.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token('li-user')}"}

    bad_url = client.post("/linkedin/analyze", headers=headers, json={"linkedin_url": "https://example.com/in/bob", "headline": "SWE"})
    assert bad_url.status_code == 422

    long_headline = client.post("/linkedin/analyze", headers=headers, json={"headline": "x" * 221})
    assert long_headline.status_code == 422

    ok = client.post(
        "/linkedin/analyze",
        headers=headers,
        json={"linkedin_url": "https://www.linkedin.com/in/alice-dev", "headline": "Senior Backend Engineer", "about": "Building fast APIs."},
    )
    assert ok.status_code == 200
    assert "Terms of Service" in ok.json()["tos_warning"]
    assert ok.json()["fallback_used"] is True
    aid = ok.json()["id"]

    pdf = client.get(f"/linkedin/analyses/{aid}/pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")

    # 30-day retention cleanup (admin only)
    admin_res = client.post("/linkedin/retention/cleanup", headers={"Authorization": f"Bearer {_token('admin-1', role='admin')}"})
    assert admin_res.status_code == 200
    assert admin_res.json()["deleted_count"] == 1

    # Persistence failure returns 500 instead of persisted:false
    monkeypatch.setattr(linkedin_api, "supabase", SimpleNamespace(table=lambda _n: SimpleNamespace(insert=lambda _r: SimpleNamespace(execute=lambda: SimpleNamespace(data=[])))))
    fail = client.post("/linkedin/analyze", headers=headers, json={"headline": "Backend Dev"})
    assert fail.status_code == 500


# ─── Item 5: Project validation, GitHub languages, manifests, rate-limit fallback ─

def test_project_validation_languages_manifests_and_github_fallback(monkeypatch, tmp_path):
    import app.api.projects as projects_api

    fake_db = FakeSupabase({"projects": [], "technologies": [], "project_technologies": [], "project_analysis": [], "ai_logs": []})
    monkeypatch.setattr(projects_api, "supabase", fake_db)
    monkeypatch.setattr(projects_api.gemini_service, "_call_gemini", lambda *_a, **_kw: (_ for _ in ()).throw(Exception("offline")))

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token('proj-user')}"}

    bad = client.post("/projects/analyze", headers=headers, json={"project_name": "ab", "description": "too short", "technologies": ["Python"]})
    assert bad.status_code == 422

    # ZIP with package.json & requirements.txt
    buf = BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("package.json", '{"name":"demo"}')
        z.writestr("requirements.txt", "fastapi\n")
        z.writestr("app.py", "print('ok')\n")
    zip_res = client.post(
        "/projects/analyze-codebase",
        headers=headers,
        data={"project_name": "Fullstack App", "description": "A" * 60, "technologies": "Python,React"},
        files={"file": ("repo.zip", buf.getvalue(), "application/zip")},
    )
    assert zip_res.status_code == 200
    assert set(zip_res.json()["manifest_files_detected"]) == {"package.json", "requirements.txt"}

    # GitHub rate-limit triggers description-only fallback
    monkeypatch.setattr(
        projects_api,
        "fetch_github_repo_insights",
        lambda _url: (_ for _ in ()).throw(codebase_parser.GitHubRateLimitError("rate limit")),
    )
    gh_res = client.post(
        "/projects/analyze-codebase",
        headers=headers,
        data={"project_name": "GitHub Repo", "description": "B" * 60, "github_url": "https://github.com/org/repo"},
    )
    assert gh_res.status_code == 200
    assert gh_res.json()["github_fallback_used"] is True

    # GitHub languages API + GITHUB_TOKEN header
    monkeypatch.setattr(codebase_parser, "GITHUB_TOKEN", "ghp_test_token")
    seen_headers = {}

    def fake_get(url, headers=None, timeout=15):
        seen_headers.update(headers or {})
        return SimpleNamespace(status_code=200, json=lambda: {"Python": 800, "TypeScript": 200})

    monkeypatch.setattr(codebase_parser.requests, "get", fake_get)
    langs = codebase_parser.fetch_github_languages("org/repo", codebase_parser._github_headers())
    assert langs == {"Python": 80.0, "TypeScript": 20.0}
    assert seen_headers.get("Authorization") == "Bearer ghp_test_token"


# ─── Item 6 & 7: Resume PDF, >=5 suggestions, Gemini retry/jitter/tokens ─────

def test_resume_pdf_min5_suggestions_and_gemini_retry_with_tokens(monkeypatch):
    import app.api.resume as resume_api

    with pytest.raises(Exception):
        ResumeAnalysisDetail(
            overall_score=80,
            ats_score=80,
            summary_feedback="ok",
            sections={},
            priority_action_plan=[{"section": "s", "action": "a", "potential_gain": 5, "impact": "High"}],
        )

    fake_db = FakeSupabase(
        {
            "resume_analysis": [{"id": 7, "user_id": "res-user", "ats_score": 88, "ai_feedback": json.dumps({"summary_feedback": "Solid", "priority_action_plan": [{"action": "Add metrics"}]})}],
            "security_audit_logs": [],
        }
    )
    monkeypatch.setattr(resume_api, "supabase", fake_db)
    monkeypatch.setattr(audit_service, "supabase", fake_db)

    client = TestClient(app)
    pdf = client.get("/resume/analyses/7/pdf", headers={"Authorization": f"Bearer {_token('res-user')}"})
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")

    # Gemini timeout + exponential backoff + token tracking
    svc = gs_mod.GeminiService()
    sleeps = []
    calls = {"n": 0}
    monkeypatch.setattr(svc, "_sleep", lambda s: sleeps.append(s))
    monkeypatch.setattr(gs_mod, "GEMINI_API_KEY", "test-key-1234567890")

    class FakeModel:
        def __init__(self, _name):
            pass

        def generate_content(self, _prompt, generation_config=None, request_options=None):
            calls["n"] += 1
            assert request_options == {"timeout": svc.timeout_seconds}
            if calls["n"] < 2:
                raise RuntimeError("transient 503")
            return SimpleNamespace(
                text=json.dumps({"questions": [{"question": "Q1", "category": "Technical", "difficulty": "Easy", "topic": "API"}]}),
                usage_metadata=SimpleNamespace(total_token_count=321),
            )

    monkeypatch.setattr(gs_mod.genai, "GenerativeModel", FakeModel)
    out = svc._call_gemini("prompt", gs_mod.GeneratedQuestionList)
    assert out["tokens_used"] == 321
    assert len(sleeps) == 1
    assert sleeps[0] >= 0.5


# ─── Item 8: Subjects bookmarks & real feedback ───────────────────────────────

def test_subjects_bookmarks_and_real_evaluation_feedback(monkeypatch):
    import app.api.subjects as subjects_api

    fake_db = FakeSupabase(
        {
            "users": [{"id": "sub-user", "role": "user"}],
            "questions": [{"id": 5, "topic_id": 2, "question": "Explain B-Tree", "answer": "Balanced multi-way search tree", "difficulty": "Medium"}],
            "topics": [{"id": 2, "subject_id": 1}],
            "user_question_progress": [],
            "user_subject_progress": [],
            "ai_logs": [],
        }
    )
    monkeypatch.setattr(subjects_api, "supabase", fake_db)
    monkeypatch.setattr("app.services.quota_service.supabase", fake_db)
    monkeypatch.setattr("app.services.ai_logging.supabase", fake_db)
    monkeypatch.setattr(
        gs_mod.gemini_service,
        "evaluate_answer",
        lambda **_kw: gs_mod.AnswerEvaluationAI(
            overall_score=78,
            rubric=gs_mod.AnswerRubricAI(technical_correctness=80, relevance=80, completeness=75, clarity_structure=75),
            strengths=["Accurate"],
            missing_points=[],
            incorrect_or_unclear_points=[],
            improvement_suggestions=["Mention fan-out factor"],
            improved_answer_outline=[],
            recommended_topics=[],
            feedback_summary="Good explanation of B-Tree nodes.",
        ),
    )

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token('sub-user')}"}

    bm = client.post("/subjects/questions/5/bookmark", headers=headers)
    assert bm.status_code == 200
    assert len(client.get("/subjects/bookmarks", headers=headers).json()) == 1
    assert client.delete("/subjects/questions/5/bookmark", headers=headers).json()["bookmarked"] is False

    ans = client.post("/subjects/questions/5/answer", headers=headers, json={"answer": "A self-balancing search tree."})
    assert ans.status_code == 200
    assert "Good explanation of B-Tree nodes." in ans.json()["feedback"]
    assert ans.json()["correct_answer"] == "Balanced multi-way search tree"


# ─── Item 10 & 11: Dashboard, export, delete account, photo upload, pagination ─

def test_dashboard_10_items_goals_4_charts_settings_export_delete_photo_pagination(monkeypatch):
    import app.api.notifications as notif_api
    import app.api.profile as profile_api
    import app.api.settings as settings_api

    now = datetime.now(timezone.utc)
    fake_db = FakeSupabase(
        {
            "users": [{"id": "d-user", "full_name": "Dash", "email": "d@example.com", "streak_count": 4, "role": "user", "is_verified": True}],
            "user_settings": [{"id": 1, "user_id": "d-user", "theme": "dark", "language": "en", "email_notifications": True, "push_notifications": True}],
            "interview_reports": [
                {"id": i, "session_id": 1, "overall_score": 70 + i, "generated_at": (now - timedelta(days=i)).isoformat()}
                for i in range(12)
            ],
            "interview_sessions": [{"id": 1, "user_id": "d-user", "interview_type": "Technical", "status": "completed"}],
            "roadmaps": [
                {
                    "id": 1,
                    "user_id": "d-user",
                    "status": "active",
                    "plan": {"weeks": [{"week": 1, "tasks": [{"id": "t1"}, {"id": "t2"}, {"id": "t3"}]}], "completed_items": ["t1"]},
                }
            ],
            "user_subject_progress": [{"user_id": "d-user", "completion_percentage": 60, "subjects": {"id": 1, "subject_name": "SQL"}}],
            "user_domain_progress": [{"user_id": "d-user", "completion_percentage": 40, "domains": {"id": 1, "domain_name": "Backend"}}],
            "resume_analysis": [{"id": i, "user_id": "d-user", "ats_score": 75, "uploaded_at": now.isoformat()} for i in range(12)],
            "linkedin_analysis": [],
            "projects": [],
            "user_question_progress": [{"user_id": "d-user", "solved_at": now.isoformat()}],
            "user_domain_question_progress": [],
            "performance_metrics": [],
            "notifications": [{"id": i, "user_id": "d-user", "notification_type": "info", "title": f"N{i}", "message": "M", "is_read": False, "created_at": now.isoformat()} for i in range(5)],
            "security_audit_logs": [],
        }
    )
    for mod in (dashboard_service, settings_api, profile_api, notif_api, audit_service):
        monkeypatch.setattr(mod, "supabase", fake_db)

    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_token('d-user')}"}

    dash = client.get("/dashboard/metrics", headers=headers).json()
    assert len(dash["interview_history"]) == 10
    assert len(dash["analysis_history"]) == 10
    assert dash["goals_completed"] == 1
    assert dash["total_goals"] == 3
    assert len(dash["weekly_activity"]) == 7
    assert len(dash["monthly_progress"]) == 4
    assert len(dash["skills_growth"]) >= 1
    assert len(dash["subject_completion"]) >= 1

    # Pagination
    assert len(client.get("/notifications?limit=2&offset=1", headers=headers).json()) == 2
    assert client.get("/notifications?limit=101", headers=headers).status_code == 422

    # Profile photo <= 2 MB PNG/JPG
    bad_photo = client.post("/profile/photo", headers=headers, files={"file": ("avatar.png", b"not-png", "image/png")})
    assert bad_photo.status_code == 415
    big_photo = client.post("/profile/photo", headers=headers, files={"file": ("avatar.png", b"\x89PNG\r\n\x1a\n" + b"0" * (2 * 1024 * 1024 + 10), "image/png")})
    assert big_photo.status_code == 413
    ok_photo = client.post("/profile/photo", headers=headers, files={"file": ("avatar.png", b"\x89PNG\r\n\x1a\nvalid", "image/png")})
    assert ok_photo.status_code == 200
    assert ok_photo.json()["signed_url"].startswith("https://signed.example.com/")

    # Export + delete account
    exp = client.get("/settings/export", headers=headers)
    assert exp.status_code == 200
    assert exp.json()["user"]["id"] == "d-user"
    dele = client.delete("/settings/account", headers=headers)
    assert dele.status_code == 200
    assert dele.json()["deleted"] is True
    assert "d-user" in fake_db.deleted_auth_users
