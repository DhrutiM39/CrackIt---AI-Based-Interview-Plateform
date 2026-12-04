import re
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt import InvalidTokenError

from app.core.config import ACCESS_TOKEN_EXPIRE_MINUTES, ALGORITHM, SECRET_KEY
from app.database.supabase import supabase

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

SPECIAL_CHAR_PATTERN = re.compile(r"[^A-Za-z0-9]")


def validate_password_strength(password: str) -> str:
    """Enforce password policy: min 8 chars, upper, lower, digit, and special character."""
    errors: list[str] = []
    if len(password) < 8:
        errors.append("at least 8 characters")
    if not re.search(r"[A-Z]", password):
        errors.append("an uppercase letter")
    if not re.search(r"[a-z]", password):
        errors.append("a lowercase letter")
    if not re.search(r"\d", password):
        errors.append("a number")
    if not SPECIAL_CHAR_PATTERN.search(password):
        errors.append("a special character")
    if errors:
        raise ValueError(f"Password must contain {', '.join(errors)}.")
    return password


def _is_uuid(value: str | None) -> bool:
    if not value:
        return False
    try:
        UUID(str(value))
        return True
    except (ValueError, TypeError):
        return False


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta if expires_delta else timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(token: str) -> dict:
    """Decode and validate a JWT token, raising 401 if invalid or expired."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
        return payload
    except InvalidTokenError:
        raise credentials_exception


def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
    """Extract the current user claims from the Bearer JWT token."""
    return verify_token(token)


def require_verified_user(current_user: dict = Depends(get_current_user)) -> dict:
    """Block AI endpoints for unverified users with HTTP 403 (BR-UM-3)."""
    if current_user.get("is_verified") is True:
        return current_user

    user_id = current_user.get("sub")
    if _is_uuid(user_id):
        try:
            res = (
                supabase.table("users")
                .select("is_verified, role")
                .eq("id", user_id)
                .maybe_single()
                .execute()
            )
            if res and res.data and res.data.get("is_verified") is True:
                return {
                    **current_user,
                    "is_verified": True,
                    "role": res.data.get("role", current_user.get("role", "user")),
                }
        except Exception:
            pass

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Email verification is required before using AI features.",
    )


def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Require an authenticated admin user, raising HTTP 403 otherwise."""
    role = current_user.get("role")
    user_id = current_user.get("sub")

    if _is_uuid(user_id):
        try:
            res = (
                supabase.table("users")
                .select("role")
                .eq("id", user_id)
                .maybe_single()
                .execute()
            )
            if res and res.data and res.data.get("role"):
                role = res.data["role"]
        except Exception:
            pass

    if role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required.",
        )
    return {**current_user, "role": "admin"}
