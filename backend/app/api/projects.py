"""
Project analysis API endpoints.

POST /projects/analyze           — analyze a project with Gemini
POST /projects/analyze-codebase  — analyze project codebase (ZIP or GitHub)
GET  /projects                   — paginated list of user's projects
GET  /projects/{id}              — get project with analysis
"""
import json
import logging
import os
import tempfile
import zipfile
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile

from app.core.ownership import ensure_owned_delete, get_owned_record
from app.core.pagination import PaginationParams, get_pagination, paginate_items
from app.core.rate_limit import AI_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import get_current_user, require_verified_user
from app.core.upload_security import read_validated_upload
from app.database.supabase import supabase
from app.schemas.projects import ProjectAnalysisResponse, ProjectAnalyzeRequest, ProjectSummary
from app.services.ai_logging import log_ai_call
from app.services.gemini_service import gemini_service
from app.utils.codebase_parser import (
    GitHubRateLimitError,
    MAX_ZIP_SIZE,
    fetch_github_repo_insights,
    parse_zip_with_metadata,
)

router = APIRouter(prefix="/projects", tags=["Projects"])
logger = logging.getLogger(__name__)


def _persist_project_analysis(
    *,
    user_id: str,
    project_name: str,
    description: str,
    technologies: List[str],
    github_url: Optional[str],
    live_url: Optional[str],
    ai_result,
    language_breakdown: dict[str, float],
    manifest_files: List[str],
    github_fallback_used: bool,
) -> tuple[int, int]:
    """Persist project + technologies + analysis; raises HTTP 500 on failure."""
    project_record = {
        "user_id": user_id,
        "project_title": project_name,
        "description": description,
        "github_url": github_url,
        "live_url": live_url,
    }
    p_res = supabase.table("projects").insert(project_record).execute()
    if not p_res.data:
        raise HTTPException(status_code=500, detail="Failed to save project record.")
    project_id = p_res.data[0]["id"]

    for tech_name in technologies:
        try:
            t_res = (
                supabase.table("technologies")
                .upsert({"technology_name": tech_name.strip()[:100]}, on_conflict="technology_name")
                .execute()
            )
            if t_res.data:
                tech_id = t_res.data[0]["id"]
                supabase.table("project_technologies").insert({
                    "project_id": project_id,
                    "technology_id": tech_id,
                }).execute()
        except Exception as te:
            logger.debug(f"Tech upsert minor error: {te}")

    analysis_record = {
        "project_id": project_id,
        "ai_score": ai_result.overall_score,
        "strengths": json.dumps(ai_result.strengths),
        "weaknesses": json.dumps(ai_result.weaknesses),
        "suggestions": json.dumps({
            "technical_quality": ai_result.technical_quality,
            "complexity_score": ai_result.complexity_score,
            "resume_value": ai_result.resume_value,
            "summary": ai_result.summary,
            "missing_features": ai_result.missing_features,
            "interview_questions": ai_result.interview_questions,
            "suggested_improvements": ai_result.suggested_improvements,
            "language_breakdown": language_breakdown,
            "manifest_files_detected": manifest_files,
            "github_fallback_used": github_fallback_used,
            "fallback_used": getattr(ai_result, "fallback_used", False),
        }),
    }
    a_res = supabase.table("project_analysis").insert(analysis_record).execute()
    if not a_res.data:
        raise HTTPException(status_code=500, detail="Failed to save project analysis.")
    return project_id, a_res.data[0]["id"]


@router.post(
    "/analyze",
    response_model=ProjectAnalysisResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_project"))],
)
async def analyze_project(
    body: ProjectAnalyzeRequest,
    current_user: dict = Depends(require_verified_user),
):
    """Analyze a project using Gemini AI."""
    user_id = current_user["sub"]

    project_info = {
        "project_name": body.project_name,
        "description": body.description,
        "technologies": body.technologies,
        "github_url": body.github_url,
        "live_url": body.live_url,
        "role": body.role,
        "features": body.features,
        "challenges": body.challenges,
    }

    try:
        ai_result = gemini_service.analyze_project(project_info)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Project analysis error: {e}")
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {str(e)}")

    meta = gemini_service.get_last_call_meta()
    log_ai_call(
        user_id=user_id,
        feature_name="project_analysis",
        model_name=meta.get("model_name") or "gemini-3.8-flash",
        processing_time_ms=meta.get("processing_time_ms"),
        tokens_used=meta.get("tokens_used"),
        status="fallback" if getattr(ai_result, "fallback_used", False) else (meta.get("status") or "success"),
    )

    try:
        project_id, analysis_id = _persist_project_analysis(
            user_id=user_id,
            project_name=body.project_name,
            description=body.description,
            technologies=body.technologies,
            github_url=body.github_url,
            live_url=body.live_url,
            ai_result=ai_result,
            language_breakdown={},
            manifest_files=[],
            github_fallback_used=False,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Project persistence failed: %s", e)
        raise HTTPException(status_code=500, detail="Failed to persist project analysis.") from e

    return ProjectAnalysisResponse(
        id=analysis_id,
        project_id=project_id,
        overall_score=ai_result.overall_score,
        technical_quality=ai_result.technical_quality,
        complexity_score=ai_result.complexity_score,
        resume_value=ai_result.resume_value,
        summary=ai_result.summary,
        strengths=ai_result.strengths,
        weaknesses=ai_result.weaknesses,
        missing_features=ai_result.missing_features,
        interview_questions=ai_result.interview_questions,
        suggested_improvements=ai_result.suggested_improvements,
        detected_technologies=getattr(ai_result, "detected_technologies", []),
        language_breakdown={},
        manifest_files_detected=[],
        github_fallback_used=False,
        fallback_used=getattr(ai_result, "fallback_used", False),
        persisted=True,
    )


@router.post(
    "/analyze-codebase",
    response_model=ProjectAnalysisResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_project_codebase"))],
)
async def analyze_project_codebase(
    project_name: str = Form(..., min_length=3, max_length=100),
    description: str = Form(..., min_length=50, max_length=3000),
    technologies: Optional[str] = Form(""),
    github_url: Optional[str] = Form(None),
    live_url: Optional[str] = Form(None),
    role: Optional[str] = Form(None),
    features: Optional[str] = Form(None),
    challenges: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(require_verified_user),
):
    """Analyze a project codebase from an uploaded ZIP or GitHub URL."""
    user_id = current_user["sub"]
    tech_list = [t.strip() for t in technologies.split(",") if t.strip()] if technologies else []

    codebase = ""
    manifest_files: List[str] = []
    language_breakdown: dict[str, float] = {}
    github_fallback_used = False

    try:
        if file:
            content, _ext = await read_validated_upload(
                file,
                allowed_extensions={".zip"},
                max_bytes=MAX_ZIP_SIZE,
            )
            with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tmp:
                tmp.write(content)
                tmp_path = tmp.name
            try:
                parsed = parse_zip_with_metadata(tmp_path)
                codebase = parsed["codebase"]
                manifest_files = parsed["manifest_files"]
            except (OSError, RuntimeError, zipfile.BadZipFile) as e:
                raise ValueError("The uploaded file is not a valid ZIP archive.") from e
            finally:
                os.remove(tmp_path)
        elif github_url:
            try:
                insights = fetch_github_repo_insights(github_url)
                codebase = insights["codebase"]
                manifest_files = insights["manifest_files"]
                language_breakdown = insights["language_breakdown"]
            except GitHubRateLimitError:
                github_fallback_used = True
                codebase = ""
    except HTTPException:
        raise
    except ValueError as e:
        logger.info("Codebase input was rejected: %s", e)
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        logger.exception("Failed to process project codebase")
        raise HTTPException(status_code=400, detail="Could not process the provided codebase.") from e

    project_info = {
        "project_name": project_name,
        "description": description,
        "technologies": tech_list,
        "github_url": github_url,
        "live_url": live_url,
        "role": role,
        "features": features,
        "challenges": challenges,
        "manifest_files_detected": manifest_files,
        "language_breakdown": language_breakdown,
    }

    try:
        ai_result = gemini_service.analyze_project(project_info, codebase)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Project analysis error: {e}")
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {str(e)}")

    meta = gemini_service.get_last_call_meta()
    log_ai_call(
        user_id=user_id,
        feature_name="project_analysis_codebase",
        model_name=meta.get("model_name") or "gemini-3.8-flash",
        processing_time_ms=meta.get("processing_time_ms"),
        tokens_used=meta.get("tokens_used"),
        status="fallback" if getattr(ai_result, "fallback_used", False) else (meta.get("status") or "success"),
    )

    if not tech_list and hasattr(ai_result, "detected_technologies") and ai_result.detected_technologies:
        tech_list = ai_result.detected_technologies

    try:
        project_id, analysis_id = _persist_project_analysis(
            user_id=user_id,
            project_name=project_name,
            description=description,
            technologies=tech_list,
            github_url=github_url,
            live_url=live_url,
            ai_result=ai_result,
            language_breakdown=language_breakdown,
            manifest_files=manifest_files,
            github_fallback_used=github_fallback_used,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Project persistence failed: %s", e)
        raise HTTPException(status_code=500, detail="Failed to persist project analysis.") from e

    return ProjectAnalysisResponse(
        id=analysis_id,
        project_id=project_id,
        overall_score=ai_result.overall_score,
        technical_quality=ai_result.technical_quality,
        complexity_score=ai_result.complexity_score,
        resume_value=ai_result.resume_value,
        summary=ai_result.summary,
        strengths=ai_result.strengths,
        weaknesses=ai_result.weaknesses,
        missing_features=ai_result.missing_features,
        interview_questions=ai_result.interview_questions,
        suggested_improvements=ai_result.suggested_improvements,
        detected_technologies=getattr(ai_result, "detected_technologies", []),
        language_breakdown=language_breakdown,
        manifest_files_detected=manifest_files,
        github_fallback_used=github_fallback_used,
        fallback_used=getattr(ai_result, "fallback_used", False),
        persisted=True,
    )


@router.get("", response_model=List[ProjectSummary])
async def list_projects(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    """List paginated projects for the current user."""
    user_id = current_user["sub"]
    try:
        res = (
            supabase.table("projects")
            .select("id, project_title, description, github_url, created_at, project_analysis(ai_score, strengths, weaknesses, suggestions)")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .execute()
        )
        results = []
        for p in res.data or []:
            analysis = None
            if p.get("project_analysis"):
                pa = p["project_analysis"]
                analysis = {"ai_score": pa.get("ai_score")}
                try:
                    suggestions = json.loads(pa.get("suggestions") or "{}")
                    analysis.update(suggestions)
                except Exception:
                    pass
            results.append(ProjectSummary(
                id=p["id"],
                project_title=p["project_title"],
                description=p.get("description"),
                github_url=p.get("github_url"),
                created_at=p.get("created_at"),
                analysis=analysis,
            ))
        return paginate_items(results, pagination.limit, pagination.offset)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{project_id}")
async def get_project(project_id: int, current_user: dict = Depends(get_current_user)):
    """Get a specific project with its analysis."""
    user_id = current_user["sub"]
    try:
        project = get_owned_record(
            "projects",
            project_id,
            user_id,
            select_columns="*, project_analysis(*)",
            not_found_detail="Project not found",
            client=supabase,
        )
        analysis = project.pop("project_analysis", None)
        if analysis:
            try:
                analysis["strengths"] = json.loads(analysis.get("strengths") or "[]")
                analysis["weaknesses"] = json.loads(analysis.get("weaknesses") or "[]")
                suggestions = json.loads(analysis.get("suggestions") or "{}")
                analysis.update(suggestions)
            except Exception:
                pass
        return {**project, "analysis": analysis}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: int, current_user: dict = Depends(get_current_user)):
    """Delete an owned project and its cascading analysis records."""
    ensure_owned_delete(
        "projects",
        project_id,
        current_user["sub"],
        not_found_detail="Project not found",
        client=supabase,
    )
    return Response(status_code=204)
