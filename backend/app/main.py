import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.ai_prep import router as ai_prep_router
from app.api.auth import router as auth_router
from app.api.dashboard import router as dashboard_router
from app.api.domains import router as domains_router
from app.api.interviews import ai_router, router as interviews_router
from app.api.linkedin import router as linkedin_router
from app.api.notifications import router as notifications_router
from app.api.profile import router as profile_router
from app.api.projects import router as projects_router
from app.api.reports import evaluation_router, router as reports_router
from app.api.resume import router as resume_router
from app.api.roadmap import router as roadmap_router
from app.api.settings import router as settings_router
from app.api.subjects import router as subjects_router
from app.core.config import CORS_ORIGINS
from app.core.rate_limit import RateLimitMiddleware
from app.database.supabase import supabase

app = FastAPI(
    title="CrackIt API",
    description="AI-Based Interview Preparation Platform",
    version="1.0.0",
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach standard HTTP security headers to every response."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
        )
        response.headers.setdefault(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains",
        )
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response


# Middleware stack (last added runs outermost):
# SecurityHeaders -> CORS -> RateLimit -> Routes
app.add_middleware(RateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "X-Requested-With"],
)
app.add_middleware(SecurityHeadersMiddleware)

logger = logging.getLogger(__name__)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Ensure unhandled exceptions return JSON inside CORSMiddleware so browsers see the real error instead of a CORS failure."""
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# ─── Routers ───────────────────────────────────────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(resume_router)
app.include_router(interviews_router)
app.include_router(ai_router)
app.include_router(reports_router)
app.include_router(evaluation_router)
app.include_router(roadmap_router)
app.include_router(dashboard_router)
app.include_router(subjects_router)
app.include_router(domains_router)
app.include_router(ai_prep_router)
app.include_router(linkedin_router)
app.include_router(projects_router)
app.include_router(notifications_router)
app.include_router(profile_router)
app.include_router(settings_router)


@app.get("/", tags=["Root"])
def root():
    return {"message": "Welcome to CrackIt API 🚀"}


@app.get("/health", tags=["Health"])
def health():
    """Quick connectivity check."""
    return {"status": "ok", "service": "CrackIt API"}
