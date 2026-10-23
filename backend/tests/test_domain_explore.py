import asyncio

import pytest
from fastapi import HTTPException

from app.api import domains


class FakeResult:
    def __init__(self, data):
        self.data = data


class FakeQuery:
    def __init__(self, client, table):
        self.client = client
        self.table = table
        self.filters = []
        self.operation = "select"
        self.payload = None

    def select(self, *_args):
        return self

    def eq(self, field, value):
        self.filters.append((field, value))
        return self

    def upsert(self, payload, on_conflict=None):
        self.operation = "upsert"
        self.payload = payload
        self.client.on_conflict = on_conflict
        return self

    def execute(self):
        rows = self.client.tables[self.table]
        matches = [
            row for row in rows
            if all(row.get(field) == value for field, value in self.filters)
        ]
        if self.operation == "upsert":
            if matches:
                matches[0].update(self.payload)
            else:
                rows.append(self.payload)
            return FakeResult([self.payload])
        return FakeResult(matches)


class FakeSupabase:
    def __init__(self):
        self.tables = {
            "domains": [
                {"id": 3, "domain_name": "Full Stack Development"},
                {"id": 7, "domain_name": "Data Science"},
            ],
            "user_domain_progress": [],
        }
        self.on_conflict = None

    def table(self, name):
        return FakeQuery(self, name)


def test_explore_resolves_local_domain_slug_and_saves_progress(monkeypatch):
    fake_supabase = FakeSupabase()
    monkeypatch.setattr(domains, "supabase", fake_supabase)

    result = asyncio.run(
        domains.mark_domain_explored("web", {"sub": "user-1"})
    )

    assert result == {"domain_id": 3, "progress": 5.0}
    assert fake_supabase.tables["user_domain_progress"] == [{
        "user_id": "user-1",
        "domain_id": 3,
        "completed_questions": 0,
        "total_questions": 0,
        "completion_percentage": 5.0,
        "streak": 0,
    }]
    assert fake_supabase.on_conflict == "user_id,domain_id"


def test_explore_preserves_progress_for_numeric_domain_id(monkeypatch):
    fake_supabase = FakeSupabase()
    fake_supabase.tables["user_domain_progress"].append({
        "user_id": "user-1",
        "domain_id": 7,
        "completed_questions": 2,
        "total_questions": 8,
        "completion_percentage": 25.0,
        "streak": 1,
    })
    monkeypatch.setattr(domains, "supabase", fake_supabase)

    result = asyncio.run(
        domains.mark_domain_explored("7", {"sub": "user-1"})
    )

    assert result == {"domain_id": 7, "progress": 25.0}
    assert fake_supabase.tables["user_domain_progress"][0]["completed_questions"] == 2


def test_explore_rejects_unknown_domain_slug(monkeypatch):
    monkeypatch.setattr(domains, "supabase", FakeSupabase())

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(domains.mark_domain_explored("unknown", {"sub": "user-1"}))

    assert exc_info.value.status_code == 404
