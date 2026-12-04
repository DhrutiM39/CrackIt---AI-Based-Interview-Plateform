"""
Settings API endpoints.

GET   /settings — get current user's settings
PATCH /settings — update settings
"""
import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.security import get_current_user
from app.database.supabase import supabase
from app.schemas.settings import SettingsResponse, SettingsUpdateRequest
from app.services.audit_service import get_client_ip, log_security_event

router = APIRouter(prefix="/settings", tags=["Settings"])
logger = logging.getLogger(__name__)


@router.get("", response_model=SettingsResponse)
async def get_settings(current_user: dict = Depends(get_current_user)):
    """Get the current user's settings. Creates defaults if none exist."""
    user_id = current_user["sub"]
    try:
        res = (
            supabase.table("user_settings")
            .select("id, theme, language, email_notifications, push_notifications")
            .eq("user_id", user_id)
            .execute()
        )
        if res.data:
            return res.data[0]

        # Create default settings
        default = {
            "user_id": user_id,
            "theme": "dark",
            "language": "en",
            "email_notifications": True,
            "push_notifications": True,
        }
        create_res = supabase.table("user_settings").insert(default).execute()
        if create_res.data:
            return create_res.data[0]

        return SettingsResponse()
    except Exception as e:
        logger.error(f"Get settings error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch settings")


@router.patch("")
async def update_settings(
    body: SettingsUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    """Update user settings. Only non-null fields are updated."""
    user_id = current_user["sub"]

    update_data = {}
    if body.theme is not None:
        update_data["theme"] = body.theme
    if body.language is not None:
        update_data["language"] = body.language
    if body.email_notifications is not None:
        update_data["email_notifications"] = body.email_notifications
    if body.push_notifications is not None:
        update_data["push_notifications"] = body.push_notifications

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update",
        )

    try:
        # Check if settings exist
        existing = (
            supabase.table("user_settings")
            .select("id")
            .eq("user_id", user_id)
            .execute()
        )

        if existing.data:
            res = (
                supabase.table("user_settings")
                .update(update_data)
                .eq("user_id", user_id)
                .execute()
            )
        else:
            update_data["user_id"] = user_id
            res = supabase.table("user_settings").insert(update_data).execute()

        if not res.data:
            raise HTTPException(status_code=500, detail="Failed to save settings")
        return res.data[0]
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Update settings error: {e}")
        raise HTTPException(status_code=500, detail="Failed to update settings")


@router.get("/export")
async def export_user_data(
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    """Export all user-owned profile, analysis, interview, and notification records as JSON."""
    user_id = current_user["sub"]
    profile_res = supabase.table("users").select("id, full_name, email, target_job_role, experience_level, streak_count, role, is_verified, created_at").eq("id", user_id).execute()
    settings_res = supabase.table("user_settings").select("*").eq("user_id", user_id).execute()
    resumes_res = supabase.table("resume_analysis").select("id, ats_score, uploaded_at, ai_feedback").eq("user_id", user_id).execute()
    linkedin_res = supabase.table("linkedin_analysis").select("id, linkedin_url, analysis_score, analyzed_at, ai_suggestions").eq("user_id", user_id).execute()
    projects_res = supabase.table("projects").select("id, project_title, description, github_url, created_at").eq("user_id", user_id).execute()
    interviews_res = supabase.table("interview_sessions").select("*").eq("user_id", user_id).execute()
    session_ids = [row["id"] for row in (interviews_res.data or []) if row.get("id") is not None]
    reports = []
    questions = []
    answers = []
    if session_ids:
        reports_res = (
            supabase.table("interview_reports")
            .select("*")
            .in_("session_id", session_ids)
            .execute()
        )
        reports = reports_res.data or []
        questions_res = (
            supabase.table("interview_questions")
            .select("*")
            .in_("session_id", session_ids)
            .execute()
        )
        questions = questions_res.data or []
        question_ids = [row["id"] for row in questions if row.get("id") is not None]
        if question_ids:
            answers_res = (
                supabase.table("interview_answers")
                .select("*")
                .in_("question_id", question_ids)
                .execute()
            )
            answers = answers_res.data or []

    notifications_res = supabase.table("notifications").select("*").eq("user_id", user_id).execute()
    subject_progress_res = supabase.table("user_subject_progress").select("*").eq("user_id", user_id).execute()
    question_progress_res = supabase.table("user_question_progress").select("*").eq("user_id", user_id).execute()
    domain_progress_res = supabase.table("user_domain_progress").select("*").eq("user_id", user_id).execute()
    domain_question_progress_res = supabase.table("user_domain_question_progress").select("*").eq("user_id", user_id).execute()

    log_security_event(
        "user_data_export",
        user_id=user_id,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        resource_type="user",
        resource_id=user_id,
    )

    return {
        "user": (profile_res.data or [None])[0],
        "settings": (settings_res.data or [None])[0],
        "resumes": resumes_res.data or [],
        "linkedin_analyses": linkedin_res.data or [],
        "projects": projects_res.data or [],
        "interview_sessions": interviews_res.data or [],
        "interview_reports": reports,
        "interview_questions": questions,
        "interview_answers": answers,
        "progress": {
            "subjects": subject_progress_res.data or [],
            "questions": question_progress_res.data or [],
            "domains": domain_progress_res.data or [],
            "domain_questions": domain_question_progress_res.data or [],
        },
        "notifications": notifications_res.data or [],
    }


@router.delete("/account")
async def delete_account(
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    """Delete the authenticated user's account and audit the deletion."""
    user_id = current_user["sub"]
    log_security_event(
        "account_delete",
        user_id=user_id,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        resource_type="user",
        resource_id=user_id,
    )
    try:
        supabase.auth.admin.delete_user(user_id)
    except Exception as exc:
        logger.warning("Auth admin delete_user failed for %s; account deletion can be retried.", user_id)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account deletion could not be completed. Please retry.",
        ) from exc

    return {"deleted": True, "user_id": user_id}
