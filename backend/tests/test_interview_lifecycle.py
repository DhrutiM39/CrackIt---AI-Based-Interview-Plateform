import json
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.services import interview_service, report_service
from app.services.gemini_service import AnswerEvaluationAI, AnswerRubricAI


@dataclass
class FakeResult:
    data: list
    count: int | None = None


class FakeQuery:
    def __init__(self, client, table):
        self.client = client
        self.table_name = table
        self.rows = client.tables.setdefault(table, [])
        self.filters = []
        self.operation = "select"
        self.payload = None
        self._count = None

    def select(self, *_args, count=None, **_kwargs):
        self.operation = "select"
        self._count = count
        return self

    def eq(self, field, value):
        self.filters.append(lambda row: row.get(field) == value)
        return self

    def in_(self, field, values):
        self.filters.append(lambda row: row.get(field) in values)
        return self

    def limit(self, _value):
        return self

    def order(self, *_args, **_kwargs):
        return self

    def insert(self, payload):
        self.operation = "insert"
        self.payload = payload
        return self

    def update(self, payload):
        self.operation = "update"
        self.payload = payload
        return self

    def execute(self):
        matches = [row for row in self.rows if all(predicate(row) for predicate in self.filters)]
        if self.operation == "insert":
            row = dict(self.payload)
            row.setdefault("id", self.client.next_id)
            self.client.next_id += 1
            self.rows.append(row)
            return FakeResult([row], 1)
        if self.operation == "update":
            for row in matches:
                row.update(self.payload)
            return FakeResult(matches, len(matches))
        return FakeResult(matches, len(matches) if self._count == "exact" else None)


class FakeSupabase:
    def __init__(self, tables):
        self.tables = tables
        self.next_id = 1000

    def table(self, name):
        return FakeQuery(self, name)


def evaluation():
    return AnswerEvaluationAI(
        overall_score=80,
        rubric=AnswerRubricAI(
            technical_correctness=84,
            relevance=80,
            completeness=76,
            clarity_structure=80,
        ),
        strengths=["Explains the main idea"],
        missing_points=["Mention a trade-off"],
        incorrect_or_unclear_points=[],
        improvement_suggestions=["Add one concrete example"],
        improved_answer_outline=["Define it", "Explain the trade-off"],
        recommended_topics=["Indexes"],
        feedback_summary="Good foundation with one important omission.",
    )


def client_with_session(status="in_progress", user_id="user-a"):
    return FakeSupabase(
        {
            "interview_sessions": [
                {
                    "id": 1,
                    "user_id": user_id,
                    "status": status,
                    "interview_type": "Technical",
                    "difficulty": "Medium",
                    "target_role": "Backend Developer",
                    "duration_minutes": 30,
                    "started_at": datetime.now(timezone.utc).isoformat(),
                }
            ],
            "interview_questions": [{"id": 11, "session_id": 1, "sequence_no": 1, "question_text": "What is an index?"}],
            "interview_answers": [],
            "interview_reports": [],
        }
    )


def test_user_cannot_submit_answer_to_another_users_session(monkeypatch):
    client = client_with_session(user_id="user-b")
    monkeypatch.setattr(interview_service, "supabase", client)

    with pytest.raises(HTTPException) as error:
        interview_service.evaluate_session_answer(1, 11, "user-a", "answer")

    assert error.value.status_code == 404
    assert client.tables["interview_answers"] == []


def test_user_cannot_finish_another_users_session(monkeypatch):
    client = client_with_session(user_id="user-b")
    monkeypatch.setattr(interview_service, "supabase", client)

    with pytest.raises(HTTPException) as error:
        interview_service.end_session(1, "user-a")

    assert error.value.status_code == 404


def test_duplicate_answer_returns_conflict(monkeypatch):
    client = client_with_session()
    client.tables["interview_answers"].append({"id": 20, "question_id": 11, "answer_text": "old"})
    monkeypatch.setattr(interview_service, "supabase", client)

    with pytest.raises(HTTPException) as error:
        interview_service.evaluate_session_answer(1, 11, "user-a", "new")

    assert error.value.status_code == 409
    assert len(client.tables["interview_answers"]) == 1


def test_answer_after_completion_returns_conflict(monkeypatch):
    client = client_with_session(status="completed")
    monkeypatch.setattr(interview_service, "supabase", client)

    with pytest.raises(HTTPException) as error:
        interview_service.evaluate_session_answer(1, 11, "user-a", "answer")

    assert error.value.status_code == 409


def test_report_requires_completed_session(monkeypatch):
    monkeypatch.setattr(
        report_service,
        "get_session_with_qa",
        lambda _session_id, _user_id: {"session": {"id": 1, "status": "in_progress"}, "questions": []},
    )

    with pytest.raises(HTTPException) as error:
        report_service.generate_and_save_report(1, "user-a")

    assert error.value.status_code == 409


def test_gemini_failure_keeps_saved_answer_available_for_retry(monkeypatch):
    client = client_with_session()
    monkeypatch.setattr(interview_service, "supabase", client)
    monkeypatch.setattr(
        interview_service.gemini_service,
        "_call_gemini",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("provider unavailable")),
    )

    with pytest.raises(HTTPException) as error:
        interview_service.evaluate_session_answer(1, 11, "user-a", "answer")

    assert error.value.status_code == 502
    assert "answer was saved" in error.value.detail.lower()
    assert len(client.tables["interview_answers"]) == 1
    assert client.tables["interview_answers"][0]["answer_text"] == "answer"
    assert client.tables["interview_answers"][0].get("ai_score") is None


def test_retry_evaluates_saved_answer_without_inserting_a_duplicate(monkeypatch):
    client = client_with_session()
    monkeypatch.setattr(interview_service, "supabase", client)
    calls = []

    def evaluate(**_kwargs):
        calls.append(True)
        if len(calls) == 1:
            raise HTTPException(502, "provider unavailable")
        return evaluation()

    monkeypatch.setattr(interview_service.gemini_service, "evaluate_answer", evaluate)

    with pytest.raises(HTTPException):
        interview_service.evaluate_session_answer(1, 11, "user-a", "answer")
    result = interview_service.evaluate_session_answer(1, 11, "user-a", "answer")

    assert result["evaluation"]["overall_score"] == 80
    assert len(client.tables["interview_answers"]) == 1
    assert client.tables["interview_answers"][0]["ai_score"] == 80


def test_repeated_successful_answer_returns_saved_evaluation_without_regeneration(monkeypatch):
    client = client_with_session()
    monkeypatch.setattr(interview_service, "supabase", client)
    monkeypatch.setattr(interview_service.gemini_service, "evaluate_answer", lambda **_kwargs: evaluation())

    first = interview_service.evaluate_session_answer(1, 11, "user-a", "answer")
    monkeypatch.setattr(
        interview_service.gemini_service,
        "evaluate_answer",
        lambda **_kwargs: pytest.fail("A saved evaluation should be reused"),
    )
    second = interview_service.evaluate_session_answer(1, 11, "user-a", "answer")

    assert second["evaluation"] == first["evaluation"]
    assert len(client.tables["interview_answers"]) == 1


def test_answer_evaluation_does_not_fabricate_feedback_when_gemini_fails(monkeypatch):
    monkeypatch.setattr(
        interview_service.gemini_service,
        "_call_gemini",
        lambda *_args, **_kwargs: (_ for _ in ()).throw(RuntimeError("provider unavailable")),
    )

    with pytest.raises(HTTPException) as error:
        interview_service.gemini_service.evaluate_answer(
            question="Explain database indexes.",
            answer="A database index speeds up lookups.",
        )

    assert error.value.status_code == 502
    assert error.value.detail == "AI answer evaluation failed. No feedback was generated; please retry."


def test_valid_rubric_output_is_validated_and_stored(monkeypatch):
    client = client_with_session()
    monkeypatch.setattr(interview_service, "supabase", client)
    monkeypatch.setattr(interview_service.gemini_service, "evaluate_answer", lambda **_kwargs: evaluation())

    result = interview_service.evaluate_session_answer(1, 11, "user-a", "An index speeds up lookups.")

    assert result["evaluation"]["overall_score"] == 80
    assert result["evaluation"]["rubric"]["technical_correctness"] == 84
    assert len(client.tables["interview_answers"]) == 1
    stored = json.loads(client.tables["interview_answers"][0]["ai_feedback"])
    assert stored["feedback_summary"] == "Good foundation with one important omission."


def test_ai_follow_up_is_generated_and_persisted_after_answer(monkeypatch):
    client = client_with_session()
    client.tables["interview_answers"].append({
        "id": 21,
        "question_id": 11,
        "answer_text": "An index speeds up lookups by avoiding a full table scan.",
    })
    monkeypatch.setattr(interview_service, "supabase", client)
    monkeypatch.setattr(
        interview_service.gemini_service,
        "generate_interview_follow_up",
        lambda **_kwargs: "How do indexes affect write performance?",
    )

    question = interview_service.create_interview_follow_up(1, 11, "user-a")

    assert question["question_text"] == "How do indexes affect write performance?"
    assert question["sequence_no"] == 2
    assert question in client.tables["interview_questions"]


def test_retry_ai_questions_updates_same_session_questions(monkeypatch):
    client = client_with_session()
    monkeypatch.setattr(interview_service, "supabase", client)
    monkeypatch.setattr(
        interview_service.gemini_service,
        "generate_questions",
        lambda **_kwargs: SimpleNamespace(
            questions=[SimpleNamespace(question="How do indexes improve database queries?")],
            fallback_used=False,
        ),
    )

    questions = interview_service.retry_interview_questions(1, "user-a")

    assert len(client.tables["interview_sessions"]) == 1
    assert questions[0]["id"] == 11
    assert questions[0]["question_text"] == "How do indexes improve database queries?"


def test_retry_ai_questions_rejects_sessions_with_submitted_answers(monkeypatch):
    client = client_with_session()
    client.tables["interview_answers"].append({"id": 21, "question_id": 11, "answer_text": "Already submitted"})
    monkeypatch.setattr(interview_service, "supabase", client)
    monkeypatch.setattr(
        interview_service.gemini_service,
        "generate_questions",
        lambda **_kwargs: pytest.fail("AI generation must not run after an answer exists"),
    )

    with pytest.raises(HTTPException) as error:
        interview_service.retry_interview_questions(1, "user-a")

    assert error.value.status_code == 409
    assert client.tables["interview_questions"][0]["question_text"] == "What is an index?"


def test_create_session_persists_selected_duration_and_experience(monkeypatch):
    client = FakeSupabase({"interview_sessions": []})
    monkeypatch.setattr(interview_service, "supabase", client)

    session = interview_service.create_session(
        "user-a",
        "Technical",
        "Backend Developer",
        "Medium",
        duration_minutes=45,
        experience_level="5-8 years",
    )

    assert session["duration_minutes"] == 45
    assert session["experience_level"] == "5-8 years"


def test_missing_duration_column_returns_actionable_schema_error(monkeypatch):
    class BrokenInsert:
        def insert(self, _payload):
            return self

        def execute(self):
            raise RuntimeError("PGRST204: duration_minutes missing from schema cache")

    monkeypatch.setattr(interview_service, "supabase", type(
        "Client",
        (),
        {"table": lambda _self, _name: BrokenInsert()},
    )())

    with pytest.raises(HTTPException) as error:
        interview_service.create_session(
            "user-a",
            "Technical",
            "Backend Developer",
            "Medium",
        )

    assert error.value.status_code == 503
    assert "migration" in error.value.detail.lower()
    assert "PGRST204" not in error.value.detail


@pytest.mark.parametrize("operation", ["evaluate", "save", "resume"])
def test_expired_session_cannot_accept_or_resume_work(operation, monkeypatch):
    status = "abandoned" if operation == "resume" else "in_progress"
    client = client_with_session(status=status)
    session = client.tables["interview_sessions"][0]
    session["duration_minutes"] = 15
    session["started_at"] = (datetime.now(timezone.utc) - timedelta(minutes=16)).isoformat()
    monkeypatch.setattr(interview_service, "supabase", client)

    with pytest.raises(HTTPException) as error:
        if operation == "evaluate":
            interview_service.evaluate_session_answer(1, 11, "user-a", "answer")
        elif operation == "save":
            interview_service.save_question_answer(
                1,
                "user-a",
                "Another question",
                2,
                answer_text="answer",
            )
        else:
            interview_service.resume_dropped_session(1, "user-a")

    assert error.value.status_code == 409
    assert session["status"] == "completed"
    assert session["ended_at"] is not None
    assert client.tables["interview_answers"] == []
    assert len(client.tables["interview_questions"]) == 1
