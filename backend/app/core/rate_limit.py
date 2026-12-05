"""In-memory sliding-window rate limiter with Retry-After support."""
from __future__ import annotations

import math
import threading
import time
from collections import defaultdict, deque
from typing import Deque

import jwt
from fastapi import HTTPException, Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import ALGORITHM, SECRET_KEY


class SlidingWindowLimiter:
    """Thread-safe sliding-window counter keyed by scope and subject."""

    def __init__(self) -> None:
        self._buckets: dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str, max_requests: int, window_seconds: int) -> int | None:
        """Record a request; return Retry-After seconds if limit exceeded, else None."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                retry_after = max(1, math.ceil(bucket[0] + window_seconds - now))
                return retry_after
            bucket.append(now)
            return None

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


rate_limiter = SlidingWindowLimiter()

GLOBAL_REQUESTS_PER_MINUTE = 100
GLOBAL_WINDOW_SECONDS = 60
LOGIN_REQUESTS_PER_MINUTE = 10
AI_REQUESTS_PER_MINUTE = 15


def _extract_subject(request: Request) -> str:
    """Identify the caller by JWT user ID when available, falling back to client IP."""
    auth_header = request.headers.get("authorization") or ""
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            sub = payload.get("sub")
            if sub:
                return f"user:{sub}"
        except Exception:
            pass
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return f"ip:{forwarded_for.split(',')[0].strip()}"
    client_host = request.client.host if request.client else "unknown"
    return f"ip:{client_host}"


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Global rate limiter enforcing 100 requests/minute per user (or IP)."""

    EXEMPT_PATHS = {"/health", "/", "/openapi.json", "/docs", "/redoc"}

    async def dispatch(self, request: Request, call_next):
        if request.method == "OPTIONS" or request.url.path in self.EXEMPT_PATHS:
            return await call_next(request)

        subject = _extract_subject(request)
        retry_after = rate_limiter.check(
            key=f"global:{subject}",
            max_requests=GLOBAL_REQUESTS_PER_MINUTE,
            window_seconds=GLOBAL_WINDOW_SECONDS,
        )
        if retry_after is not None:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Global rate limit exceeded. Please try again shortly."},
                headers={"Retry-After": str(retry_after)},
            )

        return await call_next(request)


def rate_limit(max_requests: int, window_seconds: int = 60, scope: str = "endpoint"):
    """FastAPI dependency enforcing a stricter per-endpoint rate limit."""

    def _dependency(request: Request) -> None:
        subject = _extract_subject(request)
        retry_after = rate_limiter.check(
            key=f"{scope}:{subject}",
            max_requests=max_requests,
            window_seconds=window_seconds,
        )
        if retry_after is not None:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please slow down and try again later.",
                headers={"Retry-After": str(retry_after)},
            )

    return _dependency
