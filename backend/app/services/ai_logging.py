"""
AI Logging service.
Records metadata about Gemini API calls to the ai_logs table.
Never stores API keys, passwords, or sensitive raw user data.
"""
import logging
from typing import Any, Optional

from app.core.config import GEMINI_MODEL
from app.database.supabase import supabase

logger = logging.getLogger(__name__)


def extract_token_usage(response: Any) -> Optional[int]:
    """Extract total token count from a Gemini response object when available."""
    if response is None:
        return None
    usage = getattr(response, "usage_metadata", None)
    if usage is None:
        return None
    total = getattr(usage, "total_token_count", None)
    if total is not None:
        return int(total)
    prompt_tokens = getattr(usage, "prompt_token_count", 0) or 0
    candidate_tokens = getattr(usage, "candidates_token_count", 0) or 0
    combined = int(prompt_tokens) + int(candidate_tokens)
    return combined if combined > 0 else None


def log_ai_call(
    user_id: Optional[str],
    feature_name: str,
    model_name: str = GEMINI_MODEL,
    processing_time_ms: Optional[int] = None,
    tokens_used: Optional[int] = None,
    status: str = "success",
) -> None:
    """Log an AI API call to the ai_logs table. Non-blocking — errors are swallowed."""
    try:
        record = {
            "feature_name": feature_name,
            "model_name": model_name,
            "processing_time_ms": processing_time_ms,
            "tokens_used": tokens_used,
            "prompt": f"status:{status}",
            "response": None,
        }
        if user_id:
            record["user_id"] = user_id

        supabase.table("ai_logs").insert(record).execute()
    except Exception as e:
        logger.debug(f"AI log insert failed (non-critical): {e}")
