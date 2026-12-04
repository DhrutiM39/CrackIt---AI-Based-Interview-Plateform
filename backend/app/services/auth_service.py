from datetime import datetime, timedelta, timezone
import math
from typing import Optional

from fastapi import HTTPException, status

from app.core.config import ACCESS_TOKEN_EXPIRE_MINUTES, ENVIRONMENT, FRONTEND_URL
from app.core.security import create_access_token
from app.database.supabase import supabase
from app.schemas.auth import LoginRequest, SignupRequest
from app.services.audit_service import log_security_event

MAX_FAILED_LOGIN_ATTEMPTS = 5
LOCKOUT_MINUTES = 15


def _parse_iso_datetime(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


class AuthService:

    @staticmethod
    def signup(
        user: SignupRequest,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> dict:
        """Register a new user via Supabase Auth and return a signed JWT."""
        try:
            response = supabase.auth.sign_up(
                {
                    "email": user.email,
                    "password": user.password,
                    "options": {
                        "data": {
                            "full_name": user.full_name
                        }
                    },
                }
            )
        except Exception as e:
            error_msg = getattr(e, "message", str(e))
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=error_msg or "Signup failed. Please try again.",
            )

        auth_user = response.user

        if auth_user is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Signup failed. Email may already be in use.",
            )

        is_verified = bool(getattr(auth_user, "email_confirmed_at", None))
        role = "user"

        try:
            supabase.table("users").upsert(
                {
                    "id": str(auth_user.id),
                    "full_name": user.full_name,
                    "email": user.email,
                    "role": role,
                    "is_verified": is_verified,
                }
            ).execute()
        except Exception:
            pass

        full_name = (auth_user.user_metadata or {}).get("full_name", user.full_name)

        access_token = create_access_token(
            data={
                "sub": str(auth_user.id),
                "email": auth_user.email,
                "full_name": full_name,
                "role": role,
                "is_verified": is_verified,
            },
            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        )

        log_security_event(
            "signup_success",
            user_id=str(auth_user.id),
            ip_address=ip_address,
            user_agent=user_agent,
            resource_type="user",
            resource_id=str(auth_user.id),
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": str(auth_user.id),
                "full_name": full_name,
                "email": auth_user.email,
                "role": role,
                "is_verified": is_verified,
            },
        }

    @staticmethod
    def _get_user_security_row(email: str) -> Optional[dict]:
        try:
            res = (
                supabase.table("users")
                .select("id, full_name, email, role, is_verified, failed_login_attempts, locked_until")
                .eq("email", email)
                .maybe_single()
                .execute()
            )
            if res and res.data:
                return res.data
        except Exception:
            pass
        return None

    @staticmethod
    def login(
        user: LoginRequest,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> dict:
        """Authenticate via Supabase Auth, enforcing lockout and logging audit events."""
        now = datetime.now(timezone.utc)
        existing = AuthService._get_user_security_row(user.email)
        existing_id = str(existing["id"]) if existing and existing.get("id") else None

        if existing:
            locked_until = _parse_iso_datetime(existing.get("locked_until"))
            if locked_until and locked_until > now:
                retry_after = max(1, math.ceil((locked_until - now).total_seconds()))
                log_security_event(
                    "login_locked",
                    user_id=existing_id,
                    ip_address=ip_address,
                    user_agent=user_agent,
                    metadata={"email": user.email},
                )
                raise HTTPException(
                    status_code=status.HTTP_423_LOCKED,
                    detail="Account temporarily locked due to too many failed login attempts. Try again later.",
                    headers={"Retry-After": str(retry_after)},
                )

        try:
            response = supabase.auth.sign_in_with_password(
                {
                    "email": user.email,
                    "password": user.password,
                }
            )
        except Exception as e:
            error_msg = getattr(e, "message", str(e) or "Invalid email or password")

            if "email not confirmed" in str(error_msg).lower():
                if ENVIRONMENT == "development" and existing:
                    role = existing.get("role") or "user"
                    full_name = existing.get("full_name") or ""
                    try:
                        supabase.table("users").update(
                            {"failed_login_attempts": 0, "locked_until": None}
                        ).eq("id", existing["id"]).execute()
                    except Exception:
                        pass

                    access_token = create_access_token(
                        data={
                            "sub": str(existing["id"]),
                            "email": existing["email"],
                            "full_name": full_name,
                            "role": role,
                            "is_verified": False,
                        },
                        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
                    )
                    log_security_event(
                        "login_success",
                        user_id=str(existing["id"]),
                        ip_address=ip_address,
                        user_agent=user_agent,
                        metadata={"unconfirmed_dev_bypass": True},
                    )
                    return {
                        "access_token": access_token,
                        "token_type": "bearer",
                        "user": {
                            "id": str(existing["id"]),
                            "full_name": full_name,
                            "email": existing["email"],
                            "role": role,
                            "is_verified": False,
                        },
                    }

                log_security_event(
                    "login_failure",
                    user_id=existing_id,
                    ip_address=ip_address,
                    user_agent=user_agent,
                    metadata={"email": user.email, "reason": "email_not_confirmed"},
                )
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Email not confirmed. Please check your inbox for the confirmation link.",
                )

            # Standard failed login attempt -> increment lockout counter
            failed_attempts = int((existing or {}).get("failed_login_attempts") or 0) + 1
            locked_until_val = None
            if failed_attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
                locked_until_val = (now + timedelta(minutes=LOCKOUT_MINUTES)).isoformat()

            if existing_id:
                try:
                    supabase.table("users").update(
                        {
                            "failed_login_attempts": failed_attempts,
                            "locked_until": locked_until_val,
                        }
                    ).eq("id", existing_id).execute()
                except Exception:
                    pass

            log_security_event(
                "login_locked" if locked_until_val else "login_failure",
                user_id=existing_id,
                ip_address=ip_address,
                user_agent=user_agent,
                metadata={"email": user.email, "failed_attempts": failed_attempts},
            )

            if locked_until_val:
                raise HTTPException(
                    status_code=status.HTTP_423_LOCKED,
                    detail=f"Account locked for {LOCKOUT_MINUTES} minutes after {MAX_FAILED_LOGIN_ATTEMPTS} failed login attempts.",
                    headers={"Retry-After": str(LOCKOUT_MINUTES * 60)},
                )

            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=error_msg,
                headers={"WWW-Authenticate": "Bearer"},
            )

        auth_user = response.user
        session = response.session

        if auth_user is None or session is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        full_name = (auth_user.user_metadata or {}).get("full_name", "")
        role = (existing or {}).get("role") or "user"
        is_verified = bool(
            getattr(auth_user, "email_confirmed_at", None)
            or (existing or {}).get("is_verified", False)
        )

        try:
            supabase.table("users").update(
                {
                    "failed_login_attempts": 0,
                    "locked_until": None,
                    "is_verified": is_verified,
                }
            ).eq("id", str(auth_user.id)).execute()
        except Exception:
            pass

        access_token = create_access_token(
            data={
                "sub": str(auth_user.id),
                "email": auth_user.email,
                "full_name": full_name,
                "role": role,
                "is_verified": is_verified,
            },
            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        )

        log_security_event(
            "login_success",
            user_id=str(auth_user.id),
            ip_address=ip_address,
            user_agent=user_agent,
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": str(auth_user.id),
                "full_name": full_name,
                "email": auth_user.email,
                "role": role,
                "is_verified": is_verified,
            },
        }

    @staticmethod
    def forgot_password(
        email: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> dict:
        """Initiate Supabase password recovery email without enumerating accounts."""
        existing = AuthService._get_user_security_row(email)
        try:
            redirect_to = f"{FRONTEND_URL.rstrip('/')}/reset-password" if FRONTEND_URL else None
            options = {"redirect_to": redirect_to} if redirect_to else {}
            supabase.auth.reset_password_for_email(email, options)
        except Exception:
            pass

        log_security_event(
            "password_reset_requested",
            user_id=str(existing["id"]) if existing and existing.get("id") else None,
            ip_address=ip_address,
            user_agent=user_agent,
            metadata={"email": email},
        )
        return {"message": "If an account with that email exists, a password reset link has been sent."}

    @staticmethod
    def reset_password(
        access_token: str,
        new_password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> dict:
        """Complete password reset using a Supabase recovery token."""
        try:
            user_res = supabase.auth.get_user(access_token)
            auth_user = getattr(user_res, "user", None)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired password reset token.",
            ) from exc

        if not auth_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired password reset token.",
            )

        user_id = str(auth_user.id)
        try:
            supabase.auth.admin.update_user_by_id(user_id, {"password": new_password})
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to reset password. Please request a new reset link.",
            ) from exc

        try:
            supabase.table("users").update(
                {"failed_login_attempts": 0, "locked_until": None}
            ).eq("id", user_id).execute()
        except Exception:
            pass

        log_security_event(
            "password_reset",
            user_id=user_id,
            ip_address=ip_address,
            user_agent=user_agent,
            resource_type="user",
            resource_id=user_id,
        )
        return {"message": "Password has been reset successfully."}

    @staticmethod
    def change_password(
        user_id: str,
        email: str,
        current_password: str,
        new_password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> dict:
        """Verify current password and update to the new password."""
        try:
            verify_res = supabase.auth.sign_in_with_password(
                {"email": email, "password": current_password}
            )
            if not getattr(verify_res, "user", None):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Current password is incorrect.",
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Current password is incorrect.",
            ) from exc

        try:
            supabase.auth.admin.update_user_by_id(user_id, {"password": new_password})
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to update password.",
            ) from exc

        log_security_event(
            "password_change",
            user_id=user_id,
            ip_address=ip_address,
            user_agent=user_agent,
            resource_type="user",
            resource_id=user_id,
        )
        return {"message": "Password updated successfully."}

    @staticmethod
    def get_me(user_id: str) -> dict:
        """Fetch the current user's profile from public.users table."""
        try:
            result = (
                supabase.table("users")
                .select("id, full_name, email, target_job_role, experience_level, streak_count, role, is_verified")
                .eq("id", user_id)
                .single()
                .execute()
            )
            if result.data:
                return result.data
        except Exception:
            pass

        return {
            "id": user_id,
            "full_name": "",
            "email": "",
            "target_job_role": None,
            "experience_level": None,
            "streak_count": 0,
            "role": "user",
            "is_verified": False,
        }
