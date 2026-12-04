"""Free-tier usage quotas: 3 resume analyses/day, 3 mock interviews/week, 5 quiz attempts/topic/day."""
from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status

from app.database.supabase import supabase

RESUME_DAILY_QUOTA = 3
INTERVIEW_WEEKLY_QUOTA = 3
QUIZ_TOPIC_DAILY_QUOTA = 5


def _seconds_until_next_utc_day(now: datetime) -> int:
    tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return max(1, math.ceil((tomorrow - now).total_seconds()))


def _seconds_until_next_utc_week(now: datetime) -> int:
    days_ahead = 7 - now.weekday()
    next_monday = (now + timedelta(days=days_ahead)).replace(hour=0, minute=0, second=0, microsecond=0)
    return max(1, math.ceil((next_monday - now).total_seconds()))


def _is_exempt_from_free_quota(user_id: str, role: str | None) -> bool:
    if role == "admin":
        return True
    try:
        res = supabase.table("users").select("role").eq("id", user_id).maybe_single().execute()
        if res and res.data and res.data.get("role") == "admin":
            return True
    except Exception:
        pass
    return False


def enforce_resume_daily_quota(user_id: str, role: str | None = None) -> None:
    """Enforce 3 resume analyses per day for free-tier users."""
    if _is_exempt_from_free_quota(user_id, role):
        return
    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    res = (
        supabase.table("resume_analysis")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .gte("uploaded_at", day_start)
        .execute()
    )
    used = res.count if res.count is not None else len(res.data or [])
    if used >= RESUME_DAILY_QUOTA:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Free-tier quota reached: maximum {RESUME_DAILY_QUOTA} resume analyses per day.",
            headers={"Retry-After": str(_seconds_until_next_utc_day(now))},
        )


def enforce_interview_weekly_quota(user_id: str, role: str | None = None) -> None:
    """Enforce 3 mock interviews per week for free-tier users."""
    if _is_exempt_from_free_quota(user_id, role):
        return
    now = datetime.now(timezone.utc)
    week_start = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    res = (
        supabase.table("interview_sessions")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .gte("started_at", week_start)
        .execute()
    )
    used = res.count if res.count is not None else len(res.data or [])
    if used >= INTERVIEW_WEEKLY_QUOTA:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Free-tier quota reached: maximum {INTERVIEW_WEEKLY_QUOTA} mock interviews per week.",
            headers={"Retry-After": str(_seconds_until_next_utc_week(now))},
        )


def enforce_quiz_topic_daily_quota(
    user_id: str,
    topic_scope: str,
    topic_id: int,
    role: str | None = None,
) -> str:
    """Enforce 5 quiz attempts per topic per day for free-tier users and return the feature key."""
    feature_name = f"quiz_attempt:{topic_scope}:{topic_id}"
    if _is_exempt_from_free_quota(user_id, role):
        return feature_name
    now = datetime.now(timezone.utc)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    res = (
        supabase.table("ai_logs")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .eq("feature_name", feature_name)
        .gte("created_at", day_start)
        .execute()
    )
    used = res.count if res.count is not None else len(res.data or [])
    if used >= QUIZ_TOPIC_DAILY_QUOTA:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Free-tier quota reached: maximum {QUIZ_TOPIC_DAILY_QUOTA} quiz attempts per topic per day.",
            headers={"Retry-After": str(_seconds_until_next_utc_day(now))},
        )
    return feature_name
