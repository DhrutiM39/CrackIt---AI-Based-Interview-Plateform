from pathlib import Path
import re
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.main import app
from app.api import projects as projects_api
from app.api import settings as settings_api


ROOT = Path(__file__).resolve().parents[2]


def test_users_rls_limits_self_updates_to_profile_fields():
    policy_sql = (ROOT / "database" / "rls.sql").read_text(encoding="utf-8")
    schema_sql = (ROOT / "database" / "schema.sql").read_text(encoding="utf-8")
    migration_sql = (
        ROOT
        / "database"
        / "migrations"
        / "20261204201117_users_restrict_self_updates.sql"
    ).read_text(encoding="utf-8")

    for sql in (policy_sql, schema_sql, migration_sql):
        assert not re.search(
            r"CREATE\s+POLICY\s+users_self_access\s+ON\s+public\.users\s+FOR\s+ALL",
            sql,
            re.IGNORECASE,
        )
        assert re.search(
            r"CREATE\s+POLICY\s+users_self_update\s+ON\s+public\.users\s+FOR\s+UPDATE"
            r"[\s\S]*?USING\s*\(\(SELECT\s+auth\.uid\(\)\)\s*=\s*id\)"
            r"[\s\S]*?WITH\s+CHECK\s*\(\(SELECT\s+auth\.uid\(\)\)\s*=\s*id\)",
            sql,
            re.IGNORECASE,
        )
        update_grant = re.search(
            r"GRANT\s+UPDATE\s*\(([^)]+)\)\s*ON\s+(?:TABLE\s+)?public\.users\s+TO\s+authenticated",
            sql,
            re.IGNORECASE,
        )
        assert update_grant is not None
        granted_columns = {column.strip().lower() for column in update_grant.group(1).split(",")}
        assert granted_columns == {
            "full_name",
            "target_job_role",
            "experience_level",
            "profile_photo",
        }
        assert re.search(
            r"REVOKE\s+UPDATE\s+ON\s+TABLE\s+public\.users\s+FROM\s+PUBLIC,\s*anon,\s*authenticated",
            sql,
            re.IGNORECASE,
        )


def test_interview_report_delete_policy_is_removed_and_duration_is_stored():
    schema_sql = (ROOT / "database" / "schema.sql").read_text(encoding="utf-8")
    policy_sql = (ROOT / "database" / "rls.sql").read_text(encoding="utf-8")
    migration_sql = (
        ROOT
        / "database"
        / "migrations"
        / "20261204202017_enforce_interview_duration_and_report_immutability.sql"
    ).read_text(encoding="utf-8")

    for sql in (schema_sql, policy_sql, migration_sql):
        assert not re.search(
            r"CREATE\s+POLICY\s+interview_reports_[\w]+\s+ON\s+public\.interview_reports"
            r"\s+FOR\s+DELETE",
            sql,
            re.IGNORECASE,
        )
        assert re.search(
            r"DROP\s+POLICY\s+IF\s+EXISTS\s+interview_reports_self_delete",
            sql,
            re.IGNORECASE,
        )
    assert re.search(
        r"duration_minutes\s+SMALLINT\s+NOT\s+NULL\s+DEFAULT\s+30",
        schema_sql,
        re.IGNORECASE,
    )
    assert "duration_minutes IN (15, 30, 45, 60)" in schema_sql
    assert "ADD COLUMN IF NOT EXISTS duration_minutes SMALLINT NOT NULL DEFAULT 30" in migration_sql


def test_interview_schema_repair_migration_restores_verified_missing_columns():
    migration_sql = (
        ROOT
        / "database"
        / "migrations"
        / "20261205_01_repair_interview_schema.sql"
    ).read_text(encoding="utf-8")

    for column in (
        "duration_minutes SMALLINT NOT NULL DEFAULT 30",
        "experience_level VARCHAR(50) NOT NULL DEFAULT '2-4 years'",
        "ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
        "confidence_score NUMERIC(5,2)",
    ):
        assert column.lower() in migration_sql.lower()
    assert migration_sql.lower().count(
        "add column if not exists updated_at timestamptz not null default now()"
    ) == 4
    assert re.search(
        r"NOTIFY\s+pgrst\s*,\s*'reload schema'",
        migration_sql,
        re.IGNORECASE,
    )


class _UsersTable:
    def __init__(self):
        self.delete_called = False

    def delete(self):
        self.delete_called = True
        return self

    def eq(self, *_args):
        return self

    def execute(self):
        return SimpleNamespace(data=[])


def test_account_auth_deletion_failure_keeps_profile_and_returns_retryable_error(monkeypatch):
    users_table = _UsersTable()
    supabase = SimpleNamespace(
        table=lambda _name: users_table,
        auth=SimpleNamespace(
            admin=SimpleNamespace(
                delete_user=lambda _user_id: (_ for _ in ()).throw(RuntimeError("temporary auth outage"))
            )
        ),
    )
    monkeypatch.setattr(settings_api, "supabase", supabase)
    monkeypatch.setattr(settings_api, "log_security_event", lambda *_args, **_kwargs: None)
    token = create_access_token({"sub": "retry-user", "email": "retry@example.com"})

    response = TestClient(app).delete(
        "/settings/account",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 503
    assert response.json().get("deleted") is not True
    assert "retry" in response.json()["detail"].lower()
    assert not users_table.delete_called


class _ProjectQuery:
    def __init__(self, client, table_name):
        self.client = client
        self.table_name = table_name
        self.filters = []
        self.operation = "select"

    def select(self, *_args):
        return self

    def eq(self, field, value):
        self.filters.append((field, value))
        return self

    def delete(self):
        self.operation = "delete"
        return self

    def execute(self):
        rows = self.client.tables[self.table_name]
        matched = [
            row
            for row in rows
            if all(row.get(field) == value for field, value in self.filters)
        ]
        if self.operation == "delete":
            self.client.tables[self.table_name] = [
                row for row in rows if row not in matched
            ]
        return SimpleNamespace(data=matched)


class _ProjectDatabase:
    def __init__(self, projects):
        self.tables = {"projects": projects}

    def table(self, name):
        return _ProjectQuery(self, name)


def test_project_delete_requires_ownership(monkeypatch):
    database = _ProjectDatabase(
        [
            {"id": 7, "user_id": "project-owner"},
            {"id": 8, "user_id": "project-owner"},
        ]
    )
    monkeypatch.setattr(projects_api, "supabase", database)
    client = TestClient(app)
    owner_headers = {
        "Authorization": f"Bearer {create_access_token({'sub': 'project-owner'})}"
    }
    other_headers = {
        "Authorization": f"Bearer {create_access_token({'sub': 'other-user'})}"
    }

    deleted = client.delete("/projects/7", headers=owner_headers)
    denied = client.delete("/projects/8", headers=other_headers)

    assert deleted.status_code == 204
    assert denied.status_code == 404
    assert database.tables["projects"] == [{"id": 8, "user_id": "project-owner"}]

