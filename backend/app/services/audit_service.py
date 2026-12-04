"""Security audit logging service writing events to public.security_audit_logs."""
from __future__ import annotations

import logging
from typing import Any, Optional
from uuid import UUID

from fastapi import Request

from app.database.supabase import supabase

logger = logging.getLogger(__name__)


def get_client_ip(request: Optional[Request]) -> Optional[str]:
    """Extract the client IP address from X-Forwarded-For or request.client."""
    if request is None:
        return None
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    if request.client and request.client.host:
        return str(request.client.host)[:64]
    return None


def _is_uuid(value: Optional[str]) -> bool:
    if not value:
        return False
    try:
        UUID(str(value))
        return True
    except (ValueError, TypeError):
        return False


def log_security_event(
    action: str,
    *,
    user_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    metadata: Optional[dict[str, Any]] = None,
) -> None:
    """Persist a security audit log entry. Never raises on logging failures."""
    try:
        record: dict[str, Any] = {
            "action": action[:100],
            "resource_type": resource_type[:100] if resource_type else None,
            "resource_id": str(resource_id) if resource_id is not None else None,
            "ip_address": ip_address[:64] if ip_address else None,
            "user_agent": user_agent[:500] if user_agent else None,
            "metadata": metadata or {},
        }
        if _is_uuid(user_id):
            record["user_id"] = str(user_id)

        supabase.table("security_audit_logs").insert(record).execute()
    except Exception as exc:
        logger.debug("Security audit log insert failed (non-critical): %s", exc)
