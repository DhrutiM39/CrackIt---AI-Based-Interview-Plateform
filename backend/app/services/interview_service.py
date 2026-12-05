"""
Interview session CRUD service.
Handles creating sessions, saving Q&A pairs, and ending sessions.
"""
from datetime import datetime, timedelta, timezone
import json
import logging
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status

from app.core.ownership import get_owned_record
from app.core.pagination import paginate_items
from app.database.supabase import supabase
from app.schemas.interview import parse_interview_duration_minutes
from app.services.ai_logging import log_ai_call
from app.services.gemini_service import gemini_service

logger = logging.getLogger(__name__)
RESUME_WINDOW_HOURS = 24


def create_session(
    user_id: str,
    interview_type: str,
    target_role: str,
    difficulty: str,
    duration_minutes: int = 30,
    experience_level: str = "2-4 years",
) -> Dict[str, Any]:
    """Create a new interview session row and return it."""
    try:
        result = (
            supabase.table("interview_sessions")
            .insert({
                "user_id": user_id,
                "interview_type": interview_type,
                "target_role": target_role,
                "difficulty": difficulty,
                "duration_minutes": parse_interview_duration_minutes(duration_minutes),
                "experience_level": experience_level,
                "status": "in_progress",
            })
            .execute()
        )
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to create interview session",
            )
        return result.data[0]
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("create_session error")
        error_text = str(e).lower()
        if "duration_minutes" in error_text and (
            "pgrst204" in error_text or "schema cache" in error_text or "does not exist" in error_text
        ):
            raise HTTPException(
                status_code=503,
                detail="Interview setup needs a database update. Please contact support or apply the latest interview migration.",
            ) from e
        if "experience_level" in error_text and (
            "pgrst204" in error_text or "schema cache" in error_text or "does not exist" in error_text
        ):
            raise HTTPException(
                status_code=503,
                detail="Interview setup needs a database update. Please apply the latest interview migration and retry.",
            ) from e
        raise HTTPException(
            status_code=503,
            detail="Unable to start the interview service. Please retry in a moment.",
        ) from e


def _get_latest_resume_context(user_id: str) -> Optional[str]:
    try:
        res = (
            supabase.table("resume_analysis")
            .select("parsed_text")
            .eq("user_id", user_id)
            .order("uploaded_at", desc=True)
            .limit(1)
            .execute()
        )
        if res.data and res.data[0].get("parsed_text"):
            return str(res.data[0]["parsed_text"])[:1500]
    except Exception:
        pass
    return None


def _parse_iso(ts: Optional[str]) -> Optional[datetime]:
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def _enforce_session_duration(
    session: Dict[str, Any],
    session_id: int,
    user_id: str,
    fallback_duration_minutes: int = 60,
) -> None:
    started_dt = _parse_iso(session.get("started_at"))
    if started_dt is None:
        raise HTTPException(409, "Interview session start time is unavailable.")

    raw_duration = session.get("duration_minutes")
    try:
        duration_minutes = (
            parse_interview_duration_minutes(raw_duration)
            if raw_duration is not None
            else fallback_duration_minutes
        )
    except ValueError as exc:
        raise HTTPException(500, "Interview session has an invalid duration.") from exc

    deadline = started_dt + timedelta(minutes=duration_minutes)
    if datetime.now(timezone.utc) < deadline:
        return

    if session.get("status") != "completed":
        result = (
            supabase.table("interview_sessions")
            .update({
                "status": "completed",
                "ended_at": deadline.isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            })
            .eq("id", session_id)
            .eq("user_id", user_id)
            .execute()
        )
        if not result.data:
            raise HTTPException(500, "Unable to complete expired interview session.")
    raise HTTPException(409, "Maximum interview duration exceeded; session completed.")


def resume_dropped_session(session_id: int, user_id: str) -> Dict[str, Any]:
    """Allow resuming a dropped/in-progress session within 24 hours of start."""
    session = get_owned_record(
        "interview_sessions",
        session_id,
        user_id,
        not_found_detail="Interview session not found",
        client=supabase,
    )
    if session.get("status") == "completed":
        raise HTTPException(409, "Completed interview sessions cannot be resumed.")

    _enforce_session_duration(session, session_id, user_id)

    started_dt = _parse_iso(session.get("started_at"))
    if started_dt and (datetime.now(timezone.utc) - started_dt) > timedelta(hours=RESUME_WINDOW_HOURS):
        raise HTTPException(410, "Session resume window (24 hours) has expired.")

    if session.get("status") == "abandoned":
        updated = (
            supabase.table("interview_sessions")
            .update({
                "status": "in_progress",
                "ended_at": None,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            })
            .eq("id", session_id)
            .eq("user_id", user_id)
            .execute()
        )
        if not updated.data:
            raise HTTPException(500, "Failed to resume interview session.")

    data = get_session_with_qa(session_id, user_id)
    unanswered = next((q for q in data["questions"] if not q.get("answer")), None)
    return {**data, "next_question": unanswered}


def start_ai_session(
    user_id: str,
    interview_type: str,
    target_role: str,
    difficulty: str,
    number_of_questions: int,
    experience_level: str = "2-4 years",
    duration: str = "30 min",
    language: str = "English",
) -> Dict[str, Any]:
    """Create a session and persist its Gemini-generated question set with resume context."""
    duration_minutes = parse_interview_duration_minutes(duration)
    session = create_session(
        user_id,
        interview_type,
        target_role,
        difficulty,
        duration_minutes=duration_minutes,
        experience_level=experience_level,
    )
    resume_context = _get_latest_resume_context(user_id)
    try:
        generated = gemini_service.generate_questions(
            job_role=target_role,
            difficulty=difficulty,
            number_of_questions=number_of_questions,
            category=interview_type,
            experience_level=experience_level,
            duration=duration,
            language=language,
            resume_context=resume_context,
        )
        meta = gemini_service.get_last_call_meta()
        log_ai_call(
            user_id=user_id,
            feature_name="interview_start",
            model_name=meta.get("model_name") or "gemini-3.8-flash",
            processing_time_ms=meta.get("processing_time_ms"),
            tokens_used=meta.get("tokens_used"),
            status="fallback" if getattr(generated, "fallback_used", False) else (meta.get("status") or "success"),
        )
        questions = []
        for sequence_no, generated_question in enumerate(generated.questions, 1):
            result = supabase.table("interview_questions").insert({
                "session_id": session["id"],
                "question_text": generated_question.question,
                "sequence_no": sequence_no,
            }).execute()
            if not result.data:
                raise HTTPException(500, "Failed to save generated interview question")
            questions.append(result.data[0])
        if not questions:
            raise HTTPException(502, "AI generated no interview questions")
        return {
            "session": session,
            "total_questions": len(questions),
            "question": questions[0],
            "questions": questions,
            "fallback_used": getattr(generated, "fallback_used", False),
        }
    except HTTPException:
        try:
            supabase.table("interview_sessions").update({
                "status": "abandoned",
                "ended_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }).eq("id", session["id"]).eq("user_id", user_id).execute()
        except Exception:
            logger.exception("Unable to mark failed interview session as abandoned")
        raise
    except Exception as exc:
        logger.error("start_ai_session error: %s", exc)
        try:
            supabase.table("interview_sessions").update({
                "status": "abandoned",
                "ended_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }).eq("id", session["id"]).eq("user_id", user_id).execute()
        except Exception:
            logger.exception("Unable to mark failed interview session as abandoned")
        raise HTTPException(status_code=502, detail="Unable to generate interview questions") from exc


def retry_interview_questions(
    session_id: int,
    user_id: str,
    language: str = "English",
) -> List[Dict[str, Any]]:
    """Regenerate an unanswered session's questions without creating a new session."""
    session = get_owned_record(
        "interview_sessions",
        session_id,
        user_id,
        not_found_detail="Interview session not found",
        client=supabase,
    )
    if session.get("status") != "in_progress":
        raise HTTPException(409, "This interview is no longer accepting questions.")

    _enforce_session_duration(session, session_id, user_id)
    questions = (
        supabase.table("interview_questions")
        .select("id,sequence_no")
        .eq("session_id", session_id)
        .order("sequence_no")
        .execute()
        .data
        or []
    )
    if not questions:
        raise HTTPException(409, "There are no interview questions available to retry.")

    question_ids = [question["id"] for question in questions]
    answers = (
        supabase.table("interview_answers")
        .select("id")
        .in_("question_id", question_ids)
        .execute()
        .data
        or []
    )
    if answers:
        raise HTTPException(409, "Questions cannot be regenerated after an answer has been submitted.")

    duration_minutes = session.get("duration_minutes") or 30
    generated = gemini_service.generate_questions(
        job_role=session.get("target_role") or "Software Engineer",
        difficulty=session.get("difficulty") or "Medium",
        number_of_questions=len(questions),
        category=session.get("interview_type") or "Technical",
        experience_level=session.get("experience_level") or "2-4 years",
        duration=f"{duration_minutes} min",
        language=language,
        resume_context=_get_latest_resume_context(user_id),
    )
    if getattr(generated, "fallback_used", False):
        raise HTTPException(503, "Gemini AI is still unavailable. Your curated questions remain active.")
    if len(generated.questions) != len(questions):
        raise HTTPException(502, "AI returned an unexpected number of interview questions. Please retry.")

    updated_questions: List[Dict[str, Any]] = []
    for existing, replacement in zip(questions, generated.questions):
        updated = (
            supabase.table("interview_questions")
            .update({
                "question_text": replacement.question,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            })
            .eq("id", existing["id"])
            .eq("session_id", session_id)
            .execute()
        )
        if not updated.data:
            raise HTTPException(503, "AI questions could not be saved. Please retry.")
        updated_questions.append(updated.data[0])

    return updated_questions


def evaluate_session_answer(
    session_id: int,
    question_id: int,
    user_id: str,
    answer_text: str,
    max_duration_minutes: int = 60,
) -> Dict[str, Any]:
    """Persist an answer before AI evaluation so provider failures can be retried."""
    session = get_owned_record(
        "interview_sessions",
        session_id,
        user_id,
        not_found_detail="Interview session not found",
        client=supabase,
    )
    if session.get("status") != "in_progress":
        raise HTTPException(409, "This interview is no longer accepting answers")

    _enforce_session_duration(
        session,
        session_id,
        user_id,
        fallback_duration_minutes=max_duration_minutes,
    )

    question_result = supabase.table("interview_questions").select("*").eq("id", question_id).eq("session_id", session_id).execute()
    if not question_result.data:
        raise HTTPException(404, "Interview question not found")
    question = question_result.data[0]

    answer_result = (
        supabase.table("interview_answers")
        .select("id,answer_text,ai_score,ai_feedback")
        .eq("question_id", question_id)
        .limit(1)
        .execute()
    )
    answer = answer_result.data[0] if answer_result.data else None
    if answer and answer.get("answer_text") != answer_text:
        raise HTTPException(409, "This question already has a different saved answer.")

    if answer and answer.get("ai_feedback"):
        try:
            evaluation_payload = json.loads(answer["ai_feedback"])
        except (TypeError, ValueError):
            logger.exception("Saved interview evaluation is invalid for answer %s", answer["id"])
            raise HTTPException(500, "Saved interview feedback could not be read.")
    else:
        if answer is None:
            try:
                insert_result = supabase.table("interview_answers").insert({
                    "question_id": question_id,
                    "answer_type": "text",
                    "answer_text": answer_text,
                }).execute()
                if not insert_result.data:
                    raise HTTPException(500, "Failed to save interview answer.")
                answer = insert_result.data[0]
            except HTTPException:
                raise
            except Exception as exc:
                logger.exception("Unable to persist interview answer for question %s", question_id)
                try:
                    concurrent_answer = (
                        supabase.table("interview_answers")
                        .select("id,answer_text,ai_score,ai_feedback")
                        .eq("question_id", question_id)
                        .limit(1)
                        .execute()
                    )
                except Exception:
                    logger.exception("Unable to verify answer after persistence failure")
                    raise HTTPException(503, "Unable to save your answer. Please retry.") from exc
                if not concurrent_answer.data or concurrent_answer.data[0].get("answer_text") != answer_text:
                    raise HTTPException(503, "Unable to save your answer. Please retry.") from exc
                answer = concurrent_answer.data[0]

        try:
            evaluation = gemini_service.evaluate_answer(
                question=question["question_text"],
                answer=answer_text,
                difficulty=session.get("difficulty", "Medium"),
                interview_type=session.get("interview_type", "Technical"),
                category=session.get("interview_type", "Technical"),
            )
        except HTTPException as exc:
            if "quota" in str(exc.detail).lower():
                raise HTTPException(
                    status_code=exc.status_code,
                    detail="Your answer was saved, but Gemini AI has reached its usage quota. Retry after the quota resets.",
                ) from exc
            raise HTTPException(
                status_code=exc.status_code,
                detail="Your answer was saved, but AI evaluation failed. Retry to evaluate the saved answer.",
            ) from exc
        except Exception as exc:
            logger.exception("Interview answer evaluation failed for answer %s", answer["id"])
            raise HTTPException(
                status_code=502,
                detail="Your answer was saved, but AI evaluation failed. Retry to evaluate the saved answer.",
            ) from exc

        evaluation_payload = {
            "overall_score": evaluation.overall_score,
            "rubric": evaluation.rubric.model_dump(),
            "strengths": evaluation.strengths,
            "missing_points": evaluation.missing_points,
            "incorrect_or_unclear_points": evaluation.incorrect_or_unclear_points,
            "improvement_suggestions": evaluation.improvement_suggestions,
            "improved_answer_outline": evaluation.improved_answer_outline,
            "recommended_topics": evaluation.recommended_topics,
            "feedback_summary": evaluation.feedback_summary,
        }
        try:
            updated_answer = (
                supabase.table("interview_answers")
                .update({
                    "ai_score": evaluation.overall_score,
                    "ai_feedback": json.dumps(evaluation_payload),
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                })
                .eq("id", answer["id"])
                .execute()
            )
        except Exception as exc:
            logger.exception("Unable to save interview evaluation for answer %s", answer["id"])
            raise HTTPException(
                status_code=503,
                detail="Your answer was saved, but its evaluation could not be saved. Retry to finish evaluation.",
            ) from exc
        if not updated_answer.data:
            raise HTTPException(
                status_code=503,
                detail="Your answer was saved, but its evaluation could not be saved. Retry to finish evaluation.",
            )

    if not isinstance(evaluation_payload, dict):
        raise HTTPException(500, "Saved interview feedback has an invalid format.")

    all_questions = supabase.table("interview_questions").select("*").eq("session_id", session_id).order("sequence_no").execute().data or []
    answered = supabase.table("interview_answers").select("question_id").in_("question_id", [q["id"] for q in all_questions]).execute().data if all_questions else []
    answered_ids = {item["question_id"] for item in answered}
    next_question = next((item for item in all_questions if item["id"] not in answered_ids), None)

    return {
        "question_id": question_id,
        "answer_id": answer["id"],
        "evaluation": evaluation_payload,
        "next_question": next_question,
        "completed": next_question is None,
    }


def create_interview_follow_up(
    session_id: int,
    question_id: int,
    user_id: str,
) -> Dict[str, Any]:
    """Generate and persist a follow-up question for an answered interview question."""
    session = get_owned_record(
        "interview_sessions",
        session_id,
        user_id,
        not_found_detail="Interview session not found",
        client=supabase,
    )
    if session.get("status") != "in_progress":
        raise HTTPException(409, "This interview is no longer accepting questions")

    _enforce_session_duration(session, session_id, user_id)

    question_result = (
        supabase.table("interview_questions")
        .select("*")
        .eq("id", question_id)
        .eq("session_id", session_id)
        .execute()
    )
    if not question_result.data:
        raise HTTPException(404, "Interview question not found")
    question = question_result.data[0]

    answer_result = (
        supabase.table("interview_answers")
        .select("answer_text")
        .eq("question_id", question_id)
        .limit(1)
        .execute()
    )
    if not answer_result.data or not answer_result.data[0].get("answer_text"):
        raise HTTPException(409, "Submit an answer before requesting a follow-up question.")

    follow_up_text = gemini_service.generate_interview_follow_up(
        question=question["question_text"],
        answer=answer_result.data[0]["answer_text"],
        difficulty=session.get("difficulty") or "Medium",
        interview_type=session.get("interview_type") or "Technical",
    )
    existing_questions = (
        supabase.table("interview_questions")
        .select("sequence_no")
        .eq("session_id", session_id)
        .execute()
        .data
        or []
    )
    next_sequence = max(
        (int(item.get("sequence_no") or 0) for item in existing_questions),
        default=0,
    ) + 1
    result = (
        supabase.table("interview_questions")
        .insert({
            "session_id": session_id,
            "question_text": follow_up_text,
            "sequence_no": next_sequence,
        })
        .execute()
    )
    if not result.data:
        raise HTTPException(500, "Failed to save the AI follow-up question.")
    return result.data[0]


def get_session(session_id: int, user_id: str) -> Dict[str, Any]:
    return get_session_with_qa(session_id, user_id)


def save_question_answer(
    session_id: int,
    user_id: str,
    question_text: str,
    sequence_no: int,
    answer_text: Optional[str] = None,
    ai_score: Optional[float] = None,
    ai_feedback: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Insert a question row then (optionally) its answer row.
    Returns a dict with question_id, answer_id (or None).
    """
    try:
        # Verify ownership before inserting any question or answer rows.
        session = get_owned_record(
            "interview_sessions",
            session_id,
            user_id,
            select_columns="id,status,started_at,duration_minutes",
            not_found_detail="Interview session not found",
            client=supabase,
        )
        if session.get("status") != "in_progress":
            raise HTTPException(409, "This interview is no longer accepting answers")
        _enforce_session_duration(session, session_id, user_id)

        # 1. Insert question
        q_result = (
            supabase.table("interview_questions")
            .insert({
                "session_id": session_id,
                "question_text": question_text,
                "sequence_no": sequence_no,
            })
            .execute()
        )
        if not q_result.data:
            raise HTTPException(500, "Failed to save interview question")
        question_id = q_result.data[0]["id"]

        answer_id = None
        # 2. Insert answer if we have one
        if answer_text:
            a_result = (
                supabase.table("interview_answers")
                .insert({
                    "question_id": question_id,
                    "answer_type": "text",
                    "answer_text": answer_text,
                    "ai_score": ai_score,
                    "ai_feedback": ai_feedback,
                })
                .execute()
            )
            if a_result.data:
                answer_id = a_result.data[0]["id"]

        return {
            "question_id": question_id,
            "answer_id": answer_id,
            "question_text": question_text,
            "sequence_no": sequence_no,
            "answer_text": answer_text,
            "ai_score": ai_score,
            "ai_feedback": ai_feedback,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"save_question_answer error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def end_session(session_id: int, user_id: str, reason: str = "completed") -> Dict[str, Any]:
    """Mark an owned in-progress session completed or abandoned."""
    try:
        if reason not in {"completed", "abandoned"}:
            raise HTTPException(422, "Invalid interview finish reason")

        session_row = get_owned_record(
            "interview_sessions",
            session_id,
            user_id,
            select_columns="id,status",
            not_found_detail="Interview session not found",
            client=supabase,
        )
        if session_row.get("status") != "in_progress":
            raise HTTPException(409, "This interview has already been finished")

        result = (
            supabase.table("interview_sessions")
            .update({
                "status": reason,
                "ended_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            })
            .eq("id", session_id)
            .eq("user_id", user_id)
            .execute()
        )
        if not result.data:
            raise HTTPException(409, "Interview could not be finished")
        total_result = supabase.table("interview_questions").select("id", count="exact").eq("session_id", session_id).execute()
        question_ids = [row["id"] for row in (supabase.table("interview_questions").select("id").eq("session_id", session_id).execute().data or [])]
        answered_result = supabase.table("interview_answers").select("id", count="exact").in_("question_id", question_ids).execute() if question_ids else None
        return {
            "session_id": session_id,
            "status": reason,
            "ended_at": result.data[0].get("ended_at"),
            "answered_questions": answered_result.count if answered_result else 0,
            "total_questions": total_result.count or 0,
            "report_status": "pending" if reason == "completed" else "not_available",
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"end_session error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def get_session_with_qa(session_id: int, user_id: str) -> Dict[str, Any]:
    """
    Fetch a session row plus all associated questions and answers.
    Returns a dict: { session, questions: [ { ...question, answer: {...} } ] }
    """
    try:
        # Fetch session
        session = get_owned_record(
            "interview_sessions",
            session_id,
            user_id,
            not_found_detail="Interview session not found",
            client=supabase,
        )

        # Fetch questions for this session
        q_result = (
            supabase.table("interview_questions")
            .select("*")
            .eq("session_id", session_id)
            .order("sequence_no")
            .execute()
        )
        questions_raw = q_result.data or []

        # Fetch answers for those questions
        question_ids = [q["id"] for q in questions_raw]
        answers_map: Dict[int, Dict] = {}
        if question_ids:
            a_result = (
                supabase.table("interview_answers")
                .select("*")
                .in_("question_id", question_ids)
                .execute()
            )
            for a in (a_result.data or []):
                answers_map[a["question_id"]] = a

        # Combine
        questions = []
        for q in questions_raw:
            q_copy = dict(q)
            q_copy["answer"] = answers_map.get(q["id"])
            questions.append(q_copy)

        return {"session": session, "questions": questions}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"get_session_with_qa error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def list_user_sessions(user_id: str, limit: int = 20, offset: int = 0) -> List[Dict[str, Any]]:
    """Return paginated sessions belonging to the user, most recent first."""
    try:
        result = (
            supabase.table("interview_sessions")
            .select("*")
            .eq("user_id", user_id)
            .order("started_at", desc=True)
            .execute()
        )
        return paginate_items(result.data or [], limit, offset)
    except Exception as e:
        logger.error(f"list_user_sessions error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
