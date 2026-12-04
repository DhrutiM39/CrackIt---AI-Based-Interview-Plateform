from datetime import datetime, timedelta, timezone
from io import BytesIO
from types import SimpleNamespace
import zipfile

import pytest
from fastapi.testclient import TestClient

from app.core import config, rate_limit as rl, security, upload_security
from app.main import app
from app.services import audit_service, auth_service, quota_service, resume_service
from app.utils import codebase_parser


@pytest.fixture(autouse=True)
def reset_rate_limiter_and_scanner():
    rl.rate_limiter.reset()
    upload_security.register_malware_scanner(None)
    yield
    rl.rate_limiter.reset()
    upload_security.register_malware_scanner(None)


def _make_token(sub="user-1", email="user@example.com", role="user", is_verified=True):
    return security.create_access_token(
        {"sub": sub, "email": email, "full_name": "Test User", "role": role, "is_verified": is_verified}
    )


class FakeTable:
    def __init__(self, rows_by_table, name):
        self.rows_by_table = rows_by_table
        self.name = name
        self.filters = []
        self.gte_filters = []
        self.op = "select"
        self.payload = None
        self._single = False
        self._limit = None
        self._count = None

    def select(self, *_args, count=None, **_kwargs):
        self.op = "select"
        self._count = count
        return self

    def eq(self, field, value):
        self.filters.append((field, value))
        return self

    def gte(self, field, value):
        self.gte_filters.append((field, value))
        return self

    def in_(self, field, values):
        self.filters.append((field, set(values)))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, value):
        self._limit = value
        return self

    def maybe_single(self):
        self._single = True
        return self

    def single(self):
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
        rows = self.rows_by_table.setdefault(self.name, [])

        def matches(row):
            for field, val in self.filters:
                if isinstance(val, set):
                    if row.get(field) not in val:
                        return False
                elif row.get(field) != val:
                    return False
            for field, val in self.gte_filters:
                if str(row.get(field) or "") < str(val):
                    return False
            return True

        matched = [r for r in rows if matches(r)]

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
            remaining = [r for r in rows if not matches(r)]
            self.rows_by_table[self.name] = remaining
            return SimpleNamespace(data=matched, count=len(matched))

        result = matched[: self._limit] if self._limit else matched
        if self._single:
            return SimpleNamespace(data=result[0] if result else None, count=len(result))
        return SimpleNamespace(data=result, count=len(result) if self._count == "exact" else None)


class FakeSupabase:
    def __init__(self, tables=None, auth=None):
        self.tables = tables if tables is not None else {}
        self.auth = auth or SimpleNamespace()
        self.storage = SimpleNamespace(from_=lambda _b: SimpleNamespace(remove=lambda _paths: None))

    def table(self, name):
        return FakeTable(self.tables, name)


# ─── Item 1: Config & dev bypass ──────────────────────────────────────────────

def test_config_requires_explicit_environment_and_service_role_and_unique_prod_secret():
    base = {
        "ENVIRONMENT": "production",
        "SUPABASE_URL": "https://proj.supabase.co",
        "SUPABASE_ANON_KEY": "anon-key",
        "SUPABASE_SERVICE_ROLE_KEY": "service-role-key",
        "JWT_SECRET": "prod-unique-secret-999",
        "FRONTEND_URL": "https://crackit.example.com",
    }

    loaded = config.load_settings(base)
    assert loaded["ACCESS_TOKEN_EXPIRE_MINUTES"] == 60
    assert loaded["ENVIRONMENT"] == "production"

    no_env = {k: v for k, v in base.items() if k != "ENVIRONMENT"}
    with pytest.raises(RuntimeError, match="ENVIRONMENT"):
        config.load_settings(no_env)

    no_srv = {k: v for k, v in base.items() if k != "SUPABASE_SERVICE_ROLE_KEY"}
    with pytest.raises(RuntimeError, match="SUPABASE_SERVICE_ROLE_KEY"):
        config.load_settings(no_srv)

    dev_secret_in_prod = {**base, "JWT_SECRET": "change-this-secret-key-in-development-only"}
    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        config.load_settings(dev_secret_in_prod)


def test_unconfirmed_email_dev_bypass_blocked_outside_development(monkeypatch):
    user_id = "11111111-1111-1111-1111-111111111111"
    fake_db = FakeSupabase(
        tables={
            "users": [
                {
                    "id": user_id,
                    "email": "u@example.com",
                    "full_name": "Unconfirmed",
                    "role": "user",
                    "is_verified": False,
                    "failed_login_attempts": 0,
                    "locked_until": None,
                }
            ]
        },
        auth=SimpleNamespace(
            sign_in_with_password=lambda _creds: (_ for _ in ()).throw(Exception("Email not confirmed"))
        ),
    )
    monkeypatch.setattr(auth_service, "supabase", fake_db)
    monkeypatch.setattr(audit_service, "supabase", fake_db)
    monkeypatch.setattr(auth_service, "ENVIRONMENT", "production")

    client = TestClient(app)
    res = client.post("/auth/login", json={"email": "u@example.com", "password": "Password1!"})
    assert res.status_code == 403


# ─── Item 2: /resume/sample auth & rate limit ─────────────────────────────────

def test_resume_sample_requires_auth_and_rate_limit(monkeypatch):
    client = TestClient(app)
    unauth = client.post("/resume/sample")
    assert unauth.status_code == 401

    import app.api.resume as resume_api
    monkeypatch.setattr(resume_api, "enforce_resume_daily_quota", lambda *_a, **_kw: None)
    monkeypatch.setattr(
        resume_api,
        "analyze_with_gemini",
        lambda *_a, **_kw: {"ats_score": 80, "overall_score": 82, "summary_feedback": "Good"},
    )

    token = _make_token(sub="sample-user", is_verified=True)
    headers = {"Authorization": f"Bearer {token}"}
    for _ in range(rl.AI_REQUESTS_PER_MINUTE):
        ok = client.post("/resume/sample", headers=headers)
        assert ok.status_code == 200

    limited = client.post("/resume/sample", headers=headers)
    assert limited.status_code == 429
    assert "Retry-After" in limited.headers


# ─── Item 3: Global rate limit & free-tier quotas ─────────────────────────────

def test_global_rate_limit_100_per_min_returns_429_with_retry_after(monkeypatch):
    client = TestClient(app)
    token = _make_token(sub="global-rate-user", is_verified=True)
    headers = {"Authorization": f"Bearer {token}"}

    import app.api.auth as auth_api
    monkeypatch.setattr(
        auth_api.AuthService,
        "get_me",
        staticmethod(lambda uid: {"id": uid, "full_name": "A", "email": "a@b.com", "role": "user", "is_verified": True}),
    )

    for _ in range(rl.GLOBAL_REQUESTS_PER_MINUTE):
        res = client.get("/auth/me", headers=headers)
        assert res.status_code == 200

    blocked = client.get("/auth/me", headers=headers)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1


def test_free_tier_quotas_resume_interview_and_quiz(monkeypatch):
    now_iso = datetime.now(timezone.utc).isoformat()
    fake_db = FakeSupabase(
        tables={
            "users": [{"id": "q-user", "role": "user"}],
            "resume_analysis": [{"id": i, "user_id": "q-user", "uploaded_at": now_iso} for i in range(3)],
            "interview_sessions": [{"id": i, "user_id": "q-user", "started_at": now_iso} for i in range(3)],
            "ai_logs": [
                {"id": i, "user_id": "q-user", "feature_name": "quiz_attempt:subject:9", "created_at": now_iso}
                for i in range(5)
            ],
        }
    )
    monkeypatch.setattr(quota_service, "supabase", fake_db)

    with pytest.raises(Exception) as r_exc:
        quota_service.enforce_resume_daily_quota("q-user", "user")
    assert getattr(r_exc.value, "status_code", None) == 429
    assert "Retry-After" in getattr(r_exc.value, "headers", {})

    with pytest.raises(Exception) as i_exc:
        quota_service.enforce_interview_weekly_quota("q-user", "user")
    assert getattr(i_exc.value, "status_code", None) == 429

    with pytest.raises(Exception) as q_exc:
        quota_service.enforce_quiz_topic_daily_quota("q-user", "subject", 9, "user")
    assert getattr(q_exc.value, "status_code", None) == 429


# ─── Item 4 & 9: Lockout, forgot/reset/change password, audit logs ────────────

def test_login_lockout_after_5_failures_and_audit_logs(monkeypatch):
    user_id = "22222222-2222-2222-2222-222222222222"
    fake_db = FakeSupabase(
        tables={
            "users": [
                {
                    "id": user_id,
                    "email": "lock@example.com",
                    "full_name": "Lock User",
                    "role": "user",
                    "is_verified": True,
                    "failed_login_attempts": 0,
                    "locked_until": None,
                }
            ],
            "security_audit_logs": [],
        },
        auth=SimpleNamespace(
            sign_in_with_password=lambda _creds: (_ for _ in ()).throw(Exception("Invalid login credentials"))
        ),
    )
    monkeypatch.setattr(auth_service, "supabase", fake_db)
    monkeypatch.setattr(audit_service, "supabase", fake_db)

    client = TestClient(app)
    for _ in range(4):
        res = client.post("/auth/login", json={"email": "lock@example.com", "password": "Wrong1!Password"})
        assert res.status_code == 401

    fifth = client.post("/auth/login", json={"email": "lock@example.com", "password": "Wrong1!Password"})
    assert fifth.status_code == 423
    assert "Retry-After" in fifth.headers
    assert fake_db.tables["users"][0]["failed_login_attempts"] == 5
    assert fake_db.tables["users"][0]["locked_until"] is not None

    # Subsequent attempt while locked returns 423 immediately
    sixth = client.post("/auth/login", json={"email": "lock@example.com", "password": "Wrong1!Password"})
    assert sixth.status_code == 423

    actions = [row["action"] for row in fake_db.tables["security_audit_logs"]]
    assert "login_failure" in actions
    assert "login_locked" in actions
    assert all(row["ip_address"] for row in fake_db.tables["security_audit_logs"])


def test_forgot_reset_and_change_password_endpoints(monkeypatch):
    user_id = "33333333-3333-3333-3333-333333333333"
    updated_passwords = []

    def fake_sign_in(creds):
        if creds["password"] != "OldPass1!":
            raise Exception("Invalid login credentials")
        return SimpleNamespace(user=SimpleNamespace(id=user_id, email=creds["email"]), session=object())

    fake_db = FakeSupabase(
        tables={
            "users": [{"id": user_id, "email": "pw@example.com", "full_name": "PW", "role": "user", "is_verified": True}],
            "security_audit_logs": [],
        },
        auth=SimpleNamespace(
            reset_password_for_email=lambda *_a, **_kw: None,
            get_user=lambda tok: SimpleNamespace(user=SimpleNamespace(id=user_id) if tok == "valid-recovery" else None),
            sign_in_with_password=fake_sign_in,
            admin=SimpleNamespace(update_user_by_id=lambda uid, payload: updated_passwords.append((uid, payload["password"]))),
        ),
    )
    monkeypatch.setattr(auth_service, "supabase", fake_db)
    monkeypatch.setattr(audit_service, "supabase", fake_db)

    client = TestClient(app)

    forgot = client.post("/auth/forgot-password", json={"email": "pw@example.com"})
    assert forgot.status_code == 200

    bad_reset = client.post("/auth/reset-password", json={"access_token": "valid-recovery", "new_password": "weak"})
    assert bad_reset.status_code == 422

    good_reset = client.post("/auth/reset-password", json={"access_token": "valid-recovery", "new_password": "NewStrong1!"})
    assert good_reset.status_code == 200

    token = _make_token(sub=user_id, email="pw@example.com", is_verified=True)
    headers = {"Authorization": f"Bearer {token}"}

    wrong_old = client.post(
        "/auth/change-password",
        headers=headers,
        json={"current_password": "WrongOld1!", "new_password": "NewStrong2!"},
    )
    assert wrong_old.status_code == 401

    ok_change = client.post(
        "/auth/change-password",
        headers=headers,
        json={"current_password": "OldPass1!", "new_password": "NewStrong2!"},
    )
    assert ok_change.status_code == 200
    assert updated_passwords == [(user_id, "NewStrong1!"), (user_id, "NewStrong2!")]
    actions = [row["action"] for row in fake_db.tables["security_audit_logs"]]
    assert {"password_reset_requested", "password_reset", "password_change"}.issubset(set(actions))


# ─── Item 5: Password policy ──────────────────────────────────────────────────

@pytest.mark.parametrize(
    "weak_password",
    ["short1!", "alllowercase1!", "ALLUPPERCASE1!", "NoDigitsHere!", "NoSpecial123"],
)
def test_signup_rejects_weak_passwords(weak_password):
    client = TestClient(app)
    res = client.post(
        "/auth/signup",
        json={"full_name": "Tester", "email": "tester@example.com", "password": weak_password},
    )
    assert res.status_code == 422


# ─── Item 6: Email verification, profile fields & require_admin ───────────────

def test_unverified_user_blocked_with_403_and_admin_dependency(monkeypatch):
    client = TestClient(app)

    unverified_token = _make_token(sub="unverified-1", role="user", is_verified=False)
    unverified_headers = {"Authorization": f"Bearer {unverified_token}"}

    ai_res = client.post("/questions/generate", headers=unverified_headers, json={"job_role": "Backend"})
    assert ai_res.status_code == 403

    admin_denied = client.get("/auth/admin/audit-logs", headers=unverified_headers)
    assert admin_denied.status_code == 403

    import app.api.profile as profile_api
    import app.api.auth as auth_api
    fake_db = FakeSupabase(
        tables={
            "users": [
                {
                    "id": "unverified-1",
                    "full_name": "User One",
                    "email": "u1@example.com",
                    "profile_photo": None,
                    "target_job_role": "SWE",
                    "experience_level": "Fresher",
                    "streak_count": 2,
                    "role": "user",
                    "is_verified": False,
                    "created_at": "2026-01-01T00:00:00Z",
                }
            ],
            "security_audit_logs": [],
        }
    )
    monkeypatch.setattr(profile_api, "supabase", fake_db)
    monkeypatch.setattr(auth_api, "supabase", fake_db)
    monkeypatch.setattr(audit_service, "supabase", fake_db)

    prof = client.get("/profile", headers=unverified_headers)
    assert prof.status_code == 200
    assert prof.json()["role"] == "user"
    assert prof.json()["is_verified"] is False

    admin_token = _make_token(sub="admin-1", role="admin", is_verified=True)
    admin_res = client.get("/auth/admin/audit-logs", headers={"Authorization": f"Bearer {admin_token}"})
    assert admin_res.status_code == 200
    assert any(r["action"] == "admin_view_audit_logs" for r in fake_db.tables["security_audit_logs"])


# ─── Item 7: Upload security, ZIP caps, malware hook, DELETE /resume/{id} ─────

def test_upload_magic_bytes_415_size_413_malware_and_delete(monkeypatch):
    client = TestClient(app)
    token = _make_token(sub="up-user", is_verified=True)
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Wrong magic bytes -> 415
    import app.api.resume as resume_api
    monkeypatch.setattr(resume_api, "enforce_resume_daily_quota", lambda *_a, **_kw: None)
    bad_magic = client.post(
        "/resume/analyze",
        headers=headers,
        files={"file": ("resume.pdf", b"NOT_A_PDF_HEADER", "application/pdf")},
    )
    assert bad_magic.status_code == 415

    # 2. Oversized upload -> 413
    oversized = client.post(
        "/resume/analyze",
        headers=headers,
        files={"file": ("resume.pdf", b"%PDF-" + (b"a" * (resume_service.MAX_FILE_SIZE + 100)), "application/pdf")},
    )
    assert oversized.status_code == 413

    # 3. Pluggable malware scan hook
    upload_security.register_malware_scanner(
        lambda *_a: (_ for _ in ()).throw(
            __import__("fastapi").HTTPException(status_code=422, detail="Malware detected")
        )
    )
    infected = client.post(
        "/resume/analyze",
        headers=headers,
        files={"file": ("resume.pdf", b"%PDF-1.4 sample content", "application/pdf")},
    )
    assert infected.status_code == 422

    # 4. DELETE /resume/{id} + audit log
    import app.api.resume as resume_api
    monkeypatch.setattr(resume_api, "enforce_resume_daily_quota", lambda *_a, **_kw: None)
    fake_db = FakeSupabase(
        tables={
            "resume_analysis": [{"id": 42, "user_id": "up-user", "resume_file_url": "uploaded_locally"}],
            "resume_skills": [{"id": 1, "resume_id": 42}],
            "security_audit_logs": [],
        }
    )
    monkeypatch.setattr(resume_service, "supabase", fake_db)
    monkeypatch.setattr(audit_service, "supabase", fake_db)

    deleted = client.delete("/resume/42", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True, "id": 42}
    assert fake_db.tables["resume_analysis"] == []
    assert any(r["action"] == "resume_delete" for r in fake_db.tables["security_audit_logs"])


def test_zip_entry_cap_and_path_traversal_blocked(tmp_path):
    # Entry count cap
    many_zip = tmp_path / "many.zip"
    with zipfile.ZipFile(many_zip, "w") as z:
        for i in range(codebase_parser.MAX_ZIP_ENTRIES + 5):
            z.writestr(f"f{i}.txt", "x")
    with pytest.raises(ValueError, match="maximum entry count"):
        codebase_parser.parse_zip_file(str(many_zip))

    # Path traversal
    trav_zip = tmp_path / "trav.zip"
    with zipfile.ZipFile(trav_zip, "w") as z:
        z.writestr("../../evil.py", "print(1)")
    with pytest.raises(ValueError, match="unsafe file path"):
        codebase_parser.parse_zip_file(str(trav_zip))


# ─── Item 8 & 9: Security headers, CORS in non-dev, and PDF export audit ──────

def test_security_headers_cors_origins_and_export_audit(monkeypatch):
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    assert "Content-Security-Policy" in res.headers
    assert "Strict-Transport-Security" in res.headers
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "DENY"

    prod_origins = config.get_cors_origins(
        "production", "https://app.crackit.ai", "http://localhost:5173,https://admin.crackit.ai"
    )
    assert "https://app.crackit.ai" in prod_origins
    assert "https://admin.crackit.ai" in prod_origins
    assert all("localhost" not in o and "127.0.0.1" not in o for o in prod_origins)

    # Export audit log on /reports/{id}/pdf
    import app.api.reports as reports_api
    fake_db = FakeSupabase(tables={"security_audit_logs": []})
    monkeypatch.setattr(audit_service, "supabase", fake_db)
    monkeypatch.setattr(reports_api.report_service, "get_report_by_id", lambda **_kw: {"target_role": "Backend"})
    monkeypatch.setattr(reports_api.report_service, "generate_report_pdf", lambda _rep: b"%PDF-1.4 report")

    token = _make_token(sub="exp-user", is_verified=True)
    pdf_res = client.get("/reports/7/pdf", headers={"Authorization": f"Bearer {token}"})
    assert pdf_res.status_code == 200
    assert any(r["action"] == "report_export" and r["resource_id"] == "7" for r in fake_db.tables["security_audit_logs"])
