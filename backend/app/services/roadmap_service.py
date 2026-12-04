"""Roadmap service (M9): 20+ skill gap assessment, Gemini weekly plan, edit, regenerate, and item completion."""
from __future__ import annotations

import logging
from typing import Any, Dict, List

from fastapi import HTTPException, status

from app.core.pagination import paginate_items
from app.database.supabase import supabase
from app.schemas.roadmap import RoadmapGenerateRequest, RoadmapPatchRequest, SkillAssessmentItem
from app.services.ai_logging import log_ai_call
from app.services.gemini_service import gemini_service

logger = logging.getLogger(__name__)


def compute_skill_gaps(skills: List[SkillAssessmentItem]) -> List[Dict[str, Any]]:
    gaps = []
    for item in skills:
        gap = max(0, int(item.target_level) - int(item.current_level))
        gaps.append({
            "skill": item.skill.strip(),
            "current_level": int(item.current_level),
            "target_level": int(item.target_level),
            "gap": gap,
            "priority": "High" if gap >= 35 else "Medium" if gap >= 15 else "Low",
        })
    return sorted(gaps, key=lambda g: g["gap"], reverse=True)


def _count_total_tasks(weeks: List[Dict[str, Any]]) -> int:
    total = 0
    for week in weeks:
        tasks = week.get("tasks") or []
        total += len(tasks)
    return total


def _format_roadmap_row(row: Dict[str, Any]) -> Dict[str, Any]:
    plan = row.get("plan") if isinstance(row.get("plan"), dict) else {}
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "roadmap_title": row.get("roadmap_title") or plan.get("title") or "Preparation Roadmap",
        "target_role": plan.get("target_role") or "Software Engineer",
        "status": row.get("status") or "active",
        "progress_percentage": float(row.get("progress_percentage") or 0.0),
        "skill_gaps": plan.get("skill_gaps") or [],
        "weeks": plan.get("weeks") or [],
        "completed_items": plan.get("completed_items") or [],
        "fallback_used": bool(plan.get("fallback_used", False)),
        "created_at": row.get("created_at"),
    }


def generate_roadmap(user_id: str, body: RoadmapGenerateRequest) -> Dict[str, Any]:
    """Assess >= 20 skills, archive previous active roadmap, generate weekly plan via Gemini, and persist."""
    gaps = compute_skill_gaps(body.skills)
    ai_plan = gemini_service.generate_roadmap_plan(
        target_role=body.target_role,
        weeks_count=body.weeks,
        gaps=gaps,
    )
    meta = gemini_service.get_last_call_meta()
    log_ai_call(
        user_id=user_id,
        feature_name="roadmap_generate",
        model_name=meta.get("model_name") or "gemini-3.8-flash",
        processing_time_ms=meta.get("processing_time_ms"),
        tokens_used=meta.get("tokens_used"),
        status=meta.get("status") or "success",
    )

    # Enforce one active roadmap per user by archiving prior active roadmaps
    try:
        supabase.table("roadmaps").update({"status": "archived"}).eq("user_id", user_id).eq("status", "active").execute()
    except Exception as exc:
        logger.error("Failed to archive prior roadmap for user %s: %s", user_id, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to archive previous active roadmap.",
        ) from exc

    weeks_payload = [w.model_dump() for w in ai_plan.weeks]
    plan_payload = {
        "title": ai_plan.title,
        "summary": ai_plan.summary,
        "target_role": body.target_role,
        "skill_gaps": gaps,
        "weeks": weeks_payload,
        "completed_items": [],
        "fallback_used": ai_plan.fallback_used,
    }

    res = (
        supabase.table("roadmaps")
        .insert({
            "user_id": user_id,
            "roadmap_title": ai_plan.title[:255],
            "plan": plan_payload,
            "status": "active",
            "progress_percentage": 0.0,
        })
        .execute()
    )
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist generated roadmap.",
        )

    return _format_roadmap_row(res.data[0])


def get_active_roadmap(user_id: str) -> Dict[str, Any]:
    res = (
        supabase.table("roadmaps")
        .select("*")
        .eq("user_id", user_id)
        .eq("status", "active")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active roadmap found.")
    return _format_roadmap_row(res.data[0])


def list_roadmaps(user_id: str, limit: int = 20, offset: int = 0) -> List[Dict[str, Any]]:
    res = (
        supabase.table("roadmaps")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    rows = [_format_roadmap_row(r) for r in (res.data or [])]
    return paginate_items(rows, limit, offset)


def patch_active_roadmap(user_id: str, body: RoadmapPatchRequest) -> Dict[str, Any]:
    res = (
        supabase.table("roadmaps")
        .select("*")
        .eq("user_id", user_id)
        .eq("status", "active")
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No active roadmap found.")

    row = res.data[0]
    plan = dict(row.get("plan") or {})
    weeks = list(body.weeks) if body.weeks is not None else list(plan.get("weeks") or [])
    completed_items = list(plan.get("completed_items") or [])

    if body.item_id is not None:
        should_complete = True if body.completed is None else bool(body.completed)
        if should_complete and body.item_id not in completed_items:
            completed_items.append(body.item_id)
        elif not should_complete and body.item_id in completed_items:
            completed_items.remove(body.item_id)

    total_tasks = _count_total_tasks(weeks)
    progress = round((len(completed_items) / total_tasks) * 100, 2) if total_tasks > 0 else 0.0
    progress = min(100.0, progress)

    plan["weeks"] = weeks
    plan["completed_items"] = completed_items

    update_fields: Dict[str, Any] = {
        "plan": plan,
        "progress_percentage": progress,
    }
    if body.roadmap_title is not None:
        update_fields["roadmap_title"] = body.roadmap_title
        plan["title"] = body.roadmap_title

    updated = (
        supabase.table("roadmaps")
        .update(update_fields)
        .eq("id", row["id"])
        .eq("user_id", user_id)
        .execute()
    )
    if not updated.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to update roadmap.")
    return _format_roadmap_row(updated.data[0])
