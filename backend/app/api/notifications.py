"""
Notifications API endpoints.

GET   /notifications           — list user's notifications
PATCH /notifications/{id}/read — mark as read
"""
import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.ownership import ensure_owned_update
from app.core.pagination import PaginationParams, get_pagination, paginate_items
from app.core.security import get_current_user
from app.database.supabase import supabase
from app.schemas.notifications import NotificationResponse

router = APIRouter(prefix="/notifications", tags=["Notifications"])
logger = logging.getLogger(__name__)


@router.get("", response_model=List[NotificationResponse])
async def get_notifications(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    """List paginated notifications for the current user, newest first."""
    user_id = current_user["sub"]
    try:
        res = (
            supabase.table("notifications")
            .select("id, notification_type, title, message, is_read, created_at")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .execute()
        )
        return paginate_items(res.data or [], pagination.limit, pagination.offset)
    except Exception as e:
        logger.error(f"Fetch notifications error: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch notifications")


@router.patch("/{notification_id}/read")
async def mark_notification_read(
    notification_id: int,
    current_user: dict = Depends(get_current_user),
):
    """Mark a notification as read."""
    user_id = current_user["sub"]
    try:
        ensure_owned_update(
            "notifications",
            notification_id,
            user_id,
            {"is_read": True},
            not_found_detail="Notification not found",
            client=supabase,
        )
        return {"status": "ok", "id": notification_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Mark read error: {e}")
        raise HTTPException(status_code=500, detail="Failed to update notification")
