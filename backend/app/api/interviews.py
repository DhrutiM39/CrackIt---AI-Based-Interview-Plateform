"""
Interview session API endpoints.

POST /interviews/sessions                  — create a new session
POST /interviews/sessions/{id}/answers     — save Q&A for a session
POST /interviews/sessions/{id}/end         — mark session completed
GET  /interviews/sessions                  — list user's sessions
"""
from fastapi import APIRouter, Depends, status

from app.core.pagination import PaginationParams, get_pagination
from app.core.rate_limit import AI_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import get_current_user, require_verified_user
from app.services.quota_service import enforce_interview_weekly_quota
from app.schemas.interview import (
    InterviewSessionCreate,
    InterviewSessionResponse,
    SaveQuestionAnswerRequest,
    QuestionAnswerResponse,
    InterviewStartRequest,
    InterviewAnswerRequest,
    InterviewFollowUpRequest,
    InterviewRetryQuestionsRequest,
    InterviewSessionAnswerRequest,
    InterviewAnswerResponse,
    FinishInterviewRequest,
    FinishInterviewResponse,
)
from app.services import interview_service

router = APIRouter(prefix="/interviews", tags=["Interviews"])

ai_router = APIRouter(prefix="/interview", tags=["AI Mock Interview"])


@ai_router.post(
    "/start",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_interview_start"))],
)
def start_interview(
    body: InterviewStartRequest,
    current_user: dict = Depends(require_verified_user),
):
    enforce_interview_weekly_quota(current_user["sub"], current_user.get("role"))
    return interview_service.start_ai_session(
        user_id=current_user["sub"],
        interview_type=body.interview_type,
        target_role=body.target_role,
        difficulty=body.difficulty,
        number_of_questions=body.number_of_questions,
        experience_level=body.experience_level or "2-4 years",
        duration=body.duration or "30 min",
        language=body.language or "English",
    )


@ai_router.post(
    "/{session_id}/retry-questions",
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_interview_start"))],
)
def retry_interview_questions(
    session_id: int,
    body: InterviewRetryQuestionsRequest,
    current_user: dict = Depends(require_verified_user),
):
    return interview_service.retry_interview_questions(
        session_id=session_id,
        user_id=current_user["sub"],
        language=body.language or "English",
    )


@ai_router.post(
    "/answer",
    response_model=InterviewAnswerResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_interview_answer"))],
)
def answer_interview(
    body: InterviewAnswerRequest,
    current_user: dict = Depends(require_verified_user),
):
    return interview_service.evaluate_session_answer(
        session_id=body.session_id,
        question_id=body.question_id,
        user_id=current_user["sub"],
        answer_text=body.answer_text,
    )


@ai_router.post(
    "/{session_id}/answer",
    response_model=InterviewAnswerResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_interview_answer"))],
)
def answer_interview_alias(
    session_id: int,
    body: InterviewSessionAnswerRequest,
    current_user: dict = Depends(require_verified_user),
):
    return interview_service.evaluate_session_answer(
        session_id=session_id,
        question_id=body.question_id,
        user_id=current_user["sub"],
        answer_text=body.answer_text,
    )


@ai_router.post(
    "/{session_id}/follow-up",
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_interview_follow_up"))],
)
def generate_interview_follow_up(
    session_id: int,
    body: InterviewFollowUpRequest,
    current_user: dict = Depends(require_verified_user),
):
    return interview_service.create_interview_follow_up(
        session_id=session_id,
        question_id=body.question_id,
        user_id=current_user["sub"],
    )


@ai_router.get("/history")
def interview_history(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    return interview_service.list_user_sessions(
        current_user["sub"],
        limit=pagination.limit,
        offset=pagination.offset,
    )


@ai_router.post("/{session_id}/resume")
def resume_interview(session_id: int, current_user: dict = Depends(get_current_user)):
    return interview_service.resume_dropped_session(session_id, current_user["sub"])


@ai_router.get("/{session_id}")
def get_interview(session_id: int, current_user: dict = Depends(get_current_user)):
    return interview_service.get_session(session_id, current_user["sub"])


@ai_router.post("/{session_id}/end", response_model=FinishInterviewResponse)
@ai_router.post("/{session_id}/finish", response_model=FinishInterviewResponse)
def finish_interview(
    session_id: int,
    body: FinishInterviewRequest = FinishInterviewRequest(),
    current_user: dict = Depends(get_current_user),
):
    return interview_service.end_session(session_id, current_user["sub"], body.reason.value)


@router.post(
    "/sessions",
    status_code=status.HTTP_201_CREATED,
    summary="Start a new interview session",
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="interview_session"))],
)
def create_session(
    body: InterviewSessionCreate,
    current_user: dict = Depends(get_current_user),
):
    """Create an interview session row. Returns the created session."""
    user_id: str = current_user["sub"]
    enforce_interview_weekly_quota(user_id, current_user.get("role"))
    return interview_service.create_session(
        user_id=user_id,
        interview_type=body.interview_type,
        target_role=body.target_role,
        difficulty=body.difficulty,
    )


@router.post(
    "/sessions/{session_id}/answers",
    status_code=status.HTTP_201_CREATED,
    summary="Save a question and answer for the session",
)
def save_answer(
    session_id: int,
    body: SaveQuestionAnswerRequest,
    current_user: dict = Depends(get_current_user),
):
    """Store one Q&A pair linked to the session."""
    return interview_service.save_question_answer(
        session_id=session_id,
        user_id=current_user["sub"],
        question_text=body.question_text,
        sequence_no=body.sequence_no,
        answer_text=body.answer_text,
        ai_score=body.ai_score,
        ai_feedback=body.ai_feedback,
    )


@router.post(
    "/sessions/{session_id}/end",
    summary="Mark a session as completed",
)
def end_session(
    session_id: int,
    body: FinishInterviewRequest = FinishInterviewRequest(),
    current_user: dict = Depends(get_current_user),
):
    """Update status=completed and set ended_at for the session."""
    user_id: str = current_user["sub"]
    return interview_service.end_session(session_id=session_id, user_id=user_id, reason=body.reason.value)


@router.get(
    "/sessions",
    summary="List all interview sessions for current user",
)
def list_sessions(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    user_id: str = current_user["sub"]
    return interview_service.list_user_sessions(
        user_id=user_id,
        limit=pagination.limit,
        offset=pagination.offset,
    )
