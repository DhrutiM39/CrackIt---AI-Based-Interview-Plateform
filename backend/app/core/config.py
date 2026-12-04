import os
from typing import Mapping
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv()

KNOWN_DEV_JWT_SECRETS = frozenset({
    "change-this-secret-key-in-development-only",
    "super-secret-jwt-key-crackit-development-mode-12345",
    "your-super-secret-jwt-key",
})

DEV_LOCALHOST_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
)


def _is_localhost_origin(origin: str) -> bool:
    hostname = (urlparse(origin).hostname or "").lower()
    return hostname in {"localhost", "127.0.0.1", "::1"}


def get_cors_origins(
    environment: str,
    frontend_url: str | None,
    extra_origins: str | None = None,
) -> list[str]:
    """Return allowed CORS origins; localhost origins are only enabled in development."""
    configured: list[str] = []
    for raw in [frontend_url or "", *(extra_origins.split(",") if extra_origins else [])]:
        origin = raw.strip().rstrip("/")
        if not origin:
            continue
        if environment != "development" and _is_localhost_origin(origin):
            continue
        configured.append(origin)

    if environment == "development":
        configured.extend(DEV_LOCALHOST_ORIGINS)

    return list(dict.fromkeys(configured))


def load_settings(env: Mapping[str, str] | None = None) -> dict:
    """Validate and return application configuration from environment variables."""
    source = os.environ if env is None else env

    environment = (source.get("ENVIRONMENT") or "").strip().lower()
    if not environment:
        raise RuntimeError(
            "ENVIRONMENT must be explicitly configured (e.g., 'development', 'staging', 'production')"
        )

    supabase_url = (source.get("SUPABASE_URL") or "").strip()
    if not supabase_url:
        raise RuntimeError("SUPABASE_URL must be configured")

    supabase_anon_key = (source.get("SUPABASE_ANON_KEY") or source.get("SUPABASE_KEY") or "").strip()
    supabase_service_role_key = (source.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not supabase_service_role_key:
        raise RuntimeError("SUPABASE_SERVICE_ROLE_KEY must be configured (anon fallback is disabled)")

    secret_key = (source.get("JWT_SECRET") or source.get("SECRET_KEY") or "").strip()
    if not secret_key:
        raise RuntimeError("JWT_SECRET or SECRET_KEY must be configured")
    if environment != "development" and secret_key in KNOWN_DEV_JWT_SECRETS:
        raise RuntimeError("A unique JWT_SECRET is required outside development")

    algorithm = (source.get("JWT_ALGORITHM") or source.get("ALGORITHM") or "HS256").strip()
    access_token_expire_minutes = int(source.get("ACCESS_TOKEN_EXPIRE_MINUTES") or "60")

    frontend_url = (source.get("FRONTEND_URL") or ("http://localhost:5173" if environment == "development" else "")).strip()
    cors_origins = get_cors_origins(environment, frontend_url, source.get("CORS_ORIGINS"))

    gemini_api_key = (source.get("GEMINI_API_KEY") or "").strip() or None
    gemini_model = (source.get("GEMINI_MODEL") or "gemini-3.8-flash").strip()
    if gemini_model.startswith("models/"):
        gemini_model = gemini_model.removeprefix("models/")
    if gemini_model == "gemini-2.0-flash":
        gemini_model = "gemini-3.8-flash"
    gemini_timeout_seconds = float(source.get("GEMINI_TIMEOUT_SECONDS") or "30")
    github_token = (source.get("GITHUB_TOKEN") or "").strip() or None

    return {
        "ENVIRONMENT": environment,
        "SUPABASE_URL": supabase_url,
        "SUPABASE_ANON_KEY": supabase_anon_key or None,
        "SUPABASE_SERVICE_ROLE_KEY": supabase_service_role_key,
        "SECRET_KEY": secret_key,
        "ALGORITHM": algorithm,
        "ACCESS_TOKEN_EXPIRE_MINUTES": access_token_expire_minutes,
        "FRONTEND_URL": frontend_url,
        "CORS_ORIGINS": cors_origins,
        "GEMINI_API_KEY": gemini_api_key,
        "GEMINI_MODEL": gemini_model,
        "GEMINI_TIMEOUT_SECONDS": gemini_timeout_seconds,
        "GITHUB_TOKEN": github_token,
    }


_settings = load_settings()

ENVIRONMENT: str = _settings["ENVIRONMENT"]
SUPABASE_URL: str = _settings["SUPABASE_URL"]
SUPABASE_ANON_KEY: str | None = _settings["SUPABASE_ANON_KEY"]
SUPABASE_SERVICE_ROLE_KEY: str = _settings["SUPABASE_SERVICE_ROLE_KEY"]
SECRET_KEY: str = _settings["SECRET_KEY"]
ALGORITHM: str = _settings["ALGORITHM"]
ACCESS_TOKEN_EXPIRE_MINUTES: int = _settings["ACCESS_TOKEN_EXPIRE_MINUTES"]
FRONTEND_URL: str = _settings["FRONTEND_URL"]
CORS_ORIGINS: list[str] = _settings["CORS_ORIGINS"]
GEMINI_API_KEY: str | None = _settings["GEMINI_API_KEY"]
GEMINI_MODEL: str = _settings["GEMINI_MODEL"]
GEMINI_TIMEOUT_SECONDS: float = _settings["GEMINI_TIMEOUT_SECONDS"]
GITHUB_TOKEN: str | None = _settings["GITHUB_TOKEN"]
