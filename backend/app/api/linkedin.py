"""
LinkedIn analysis API endpoints.

POST   /linkedin/analyze            — analyze profile text with Gemini
GET    /linkedin/analyses           — paginated list of user's analyses
GET    /linkedin/analyses/{id}      — get full analysis
GET    /linkedin/analyses/{id}/pdf  — download analysis report as PDF
POST   /linkedin/retention/cleanup  — admin 30-day retention cleanup
"""
from datetime import datetime, timedelta, timezone
import io
import json
import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse

from app.core.ownership import get_owned_record
from app.core.pagination import PaginationParams, get_pagination, paginate_items
from app.core.rate_limit import AI_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import get_current_user, require_admin, require_verified_user
from app.database.supabase import supabase
from app.schemas.linkedin import (
    LINKEDIN_TOS_WARNING,
    LinkedInAnalysisResponse,
    LinkedInAnalysisSummary,
    LinkedInAnalyzeRequest,
)
from app.services.ai_logging import log_ai_call
from app.services.audit_service import get_client_ip, log_security_event
from app.services.gemini_service import gemini_service

router = APIRouter(prefix="/linkedin", tags=["LinkedIn"])
logger = logging.getLogger(__name__)
RETENTION_DAYS = 30


def purge_expired_linkedin_analyses(retention_days: int = RETENTION_DAYS) -> int:
    """Delete linkedin_analysis rows older than retention_days."""
    cutoff = (datetime.now(timezone.utc) - timedelta(days=retention_days)).isoformat()
    res = supabase.table("linkedin_analysis").delete().lt("analyzed_at", cutoff).execute()
    return len(res.data or [])


def generate_linkedin_pdf(analysis: dict) -> bytes:
    """Render a LinkedIn analysis report as PDF bytes."""
    from fpdf import FPDF

    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "CrackIt - LinkedIn Profile Analysis Report", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", size=11)
    url_text = str(analysis.get("linkedin_url") or "Manual Submission").encode("latin-1", "replace").decode("latin-1")
    pdf.cell(0, 8, f"Profile URL: {url_text}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"Overall Score: {analysis.get('profile_score') or analysis.get('analysis_score') or 0}/100", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(4)
    summary_text = str(analysis.get("summary") or "N/A").encode("latin-1", "replace").decode("latin-1")
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(pdf.epw, 7, f"Summary: {summary_text}")
    pdf.ln(3)
    for label, key in (("Strengths", "strengths"), ("Weaknesses", "weaknesses"), ("Recommendations", "improvement_suggestions")):
        items = analysis.get(key) or []
        if items:
            pdf.set_font("Helvetica", "B", 12)
            pdf.set_x(pdf.l_margin)
            pdf.cell(0, 8, label, new_x="LMARGIN", new_y="NEXT")
            pdf.set_font("Helvetica", size=10)
            for item in items:
                safe_item = str(item).encode("latin-1", "replace").decode("latin-1")
                pdf.set_x(pdf.l_margin)
                pdf.multi_cell(pdf.epw, 6, f"- {safe_item}")
            pdf.ln(2)
    return bytes(pdf.output())


@router.post(
    "/analyze",
    response_model=LinkedInAnalysisResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_linkedin"))],
)
async def analyze_linkedin(
    body: LinkedInAnalyzeRequest,
    current_user: dict = Depends(require_verified_user),
):
    """Analyze a LinkedIn profile using Gemini AI."""
    user_id = current_user["sub"]

    profile_data = {}
    if body.headline:
        profile_data["headline"] = body.headline
    if body.about:
        profile_data["about"] = body.about
    if body.experience:
        profile_data["experience"] = body.experience
    if body.skills:
        profile_data["skills"] = body.skills
    if body.education:
        profile_data["education"] = body.education
    if body.projects:
        profile_data["projects"] = body.projects
    if body.certifications:
        profile_data["certifications"] = body.certifications
    if body.profile_text:
        profile_data["raw_profile_text"] = body.profile_text

    if not profile_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide at least one profile section to analyze.",
        )

    try:
        ai_result = gemini_service.analyze_linkedin(profile_data)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"LinkedIn analysis error: {e}")
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {str(e)}")

    meta = gemini_service.get_last_call_meta()
    log_ai_call(
        user_id=user_id,
        feature_name="linkedin_analysis",
        model_name=meta.get("model_name") or "gemini-3.8-flash",
        processing_time_ms=meta.get("processing_time_ms"),
        tokens_used=meta.get("tokens_used"),
        status="fallback" if ai_result.fallback_used else (meta.get("status") or "success"),
    )

    ai_suggestions = json.dumps({
        "profile_score": ai_result.profile_score,
        "headline_score": ai_result.headline_score,
        "about_score": ai_result.about_score,
        "experience_score": ai_result.experience_score,
        "skills_score": ai_result.skills_score,
        "education_score": ai_result.education_score,
        "summary": ai_result.summary,
        "strengths": ai_result.strengths,
        "weaknesses": ai_result.weaknesses,
        "missing_sections": ai_result.missing_sections,
        "keyword_suggestions": ai_result.keyword_suggestions,
        "improvement_suggestions": ai_result.improvement_suggestions,
        "tos_warning": LINKEDIN_TOS_WARNING,
        "fallback_used": ai_result.fallback_used,
    })

    record = {
        "user_id": user_id,
        "linkedin_url": body.linkedin_url or "submitted_via_form",
        "profile_data": json.dumps(profile_data),
        "analysis_score": ai_result.profile_score,
        "ai_suggestions": ai_suggestions,
        "analyzed_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        res = supabase.table("linkedin_analysis").insert(record).execute()
    except Exception as exc:
        logger.error("LinkedIn analysis persistence error: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to save LinkedIn analysis.") from exc

    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to save LinkedIn analysis.")
    analysis_id = res.data[0]["id"]

    return LinkedInAnalysisResponse(
        id=analysis_id,
        profile_score=ai_result.profile_score,
        headline_score=ai_result.headline_score,
        about_score=ai_result.about_score,
        experience_score=ai_result.experience_score,
        skills_score=ai_result.skills_score,
        education_score=ai_result.education_score,
        summary=ai_result.summary,
        strengths=ai_result.strengths,
        weaknesses=ai_result.weaknesses,
        missing_sections=ai_result.missing_sections,
        keyword_suggestions=ai_result.keyword_suggestions,
        improvement_suggestions=ai_result.improvement_suggestions,
        tos_warning=LINKEDIN_TOS_WARNING,
        fallback_used=ai_result.fallback_used,
        persisted=True,
    )


@router.get("/analyses", response_model=List[LinkedInAnalysisSummary])
async def get_linkedin_analyses(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    """List paginated LinkedIn analyses for the current user."""
    user_id = current_user["sub"]
    try:
        res = (
            supabase.table("linkedin_analysis")
            .select("id, linkedin_url, analysis_score, analyzed_at")
            .eq("user_id", user_id)
            .order("analyzed_at", desc=True)
            .execute()
        )
        return paginate_items(res.data or [], pagination.limit, pagination.offset)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/analyses/{analysis_id}")
async def get_linkedin_analysis(
    analysis_id: int,
    current_user: dict = Depends(get_current_user),
):
    """Get a specific LinkedIn analysis."""
    user_id = current_user["sub"]
    try:
        row = get_owned_record(
            "linkedin_analysis",
            analysis_id,
            user_id,
            not_found_detail="Analysis not found",
            client=supabase,
        )
        suggestions = {}
        try:
            suggestions = json.loads(row.get("ai_suggestions") or "{}")
        except Exception:
            pass

        return {
            "id": row["id"],
            "linkedin_url": row.get("linkedin_url"),
            "analysis_score": row.get("analysis_score"),
            "analyzed_at": row.get("analyzed_at"),
            "tos_warning": LINKEDIN_TOS_WARNING,
            **suggestions,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/analyses/{analysis_id}/pdf", response_class=StreamingResponse)
async def download_linkedin_pdf(
    analysis_id: int,
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    """Download a LinkedIn profile analysis report as PDF."""
    detail = await get_linkedin_analysis(analysis_id=analysis_id, current_user=current_user)
    pdf_bytes = generate_linkedin_pdf(detail)
    log_security_event(
        "linkedin_report_export",
        user_id=current_user["sub"],
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        resource_type="linkedin_analysis",
        resource_id=str(analysis_id),
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="crackit_linkedin_{analysis_id}.pdf"',
            "Content-Length": str(len(pdf_bytes)),
        },
    )


@router.post("/retention/cleanup")
async def cleanup_expired_linkedin_data(
    request: Request,
    current_user: dict = Depends(require_admin),
):
    """Admin-only retention job deleting LinkedIn analyses older than 30 days."""
    deleted_count = purge_expired_linkedin_analyses(RETENTION_DAYS)
    log_security_event(
        "linkedin_retention_cleanup",
        user_id=current_user["sub"],
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        resource_type="linkedin_analysis",
        metadata={"deleted_count": deleted_count, "retention_days": RETENTION_DAYS},
    )
    return {"deleted_count": deleted_count, "retention_days": RETENTION_DAYS}
