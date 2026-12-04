"""Centralized ownership checks for backend service-role Supabase queries."""
from __future__ import annotations

from typing import Any, Optional

from fastapi import HTTPException, status

from app.database.supabase import supabase


def get_owned_record(
    table_name: str,
    record_id: Any,
    user_id: str,
    *,
    owner_column: str = "user_id",
    select_columns: str = "*",
    not_found_detail: str = "Resource not found",
    client: Any = None,
) -> dict[str, Any]:
    """Fetch a single row owned by user_id, raising 404 if missing or owned by another user."""
    db = client or supabase
    res = (
        db.table(table_name)
        .select(select_columns)
        .eq("id", record_id)
        .eq(owner_column, user_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=not_found_detail)
    return res.data[0]


def ensure_owned_update(
    table_name: str,
    record_id: Any,
    user_id: str,
    payload: dict[str, Any],
    *,
    owner_column: str = "user_id",
    not_found_detail: str = "Resource not found",
    client: Any = None,
) -> dict[str, Any]:
    """Update a row only when owned by user_id, raising 404 otherwise."""
    db = client or supabase
    res = (
        db.table(table_name)
        .update(payload)
        .eq("id", record_id)
        .eq(owner_column, user_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=not_found_detail)
    return res.data[0]


def ensure_owned_delete(
    table_name: str,
    record_id: Any,
    user_id: str,
    *,
    owner_column: str = "user_id",
    not_found_detail: str = "Resource not found",
    client: Any = None,
) -> dict[str, Any]:
    """Verify ownership then delete a row scoped to user_id."""
    db = client or supabase
    existing = get_owned_record(
        table_name,
        record_id,
        user_id,
        owner_column=owner_column,
        not_found_detail=not_found_detail,
        client=db,
    )
    db.table(table_name).delete().eq("id", record_id).eq(owner_column, user_id).execute()
    return existing


def get_owned_report_and_session(
    report_id: int,
    user_id: str,
    *,
    client: Any = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Fetch an interview report and verify session ownership by user_id."""
    db = client or supabase
    report_res = db.table("interview_reports").select("*").eq("id", report_id).execute()
    if not report_res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    report_row = report_res.data[0]
    session_row = get_owned_record(
        "interview_sessions",
        report_row["session_id"],
        user_id,
        not_found_detail="Report not found or access denied",
        client=db,
    )
    return report_row, session_row
