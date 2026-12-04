import logging
from datetime import timedelta

from fastapi import HTTPException, status

from app.core.config import ACCESS_TOKEN_EXPIRE_MINUTES, ENVIRONMENT
from app.core.security import create_access_token
from app.database.supabase import supabase
from app.schemas.auth import LoginRequest, SignupRequest

logger = logging.getLogger(__name__)


class AuthService:

    @staticmethod
    def signup(user: SignupRequest) -> dict:
        """
        Register a new user via Supabase Auth.
        Returns our own JWT access token on success.
        """
        try:
            response = supabase.auth.sign_up(
                {
                    "email": user.email,
                    "password": user.password,
                    "options": {
                        "data": {
                            "full_name": user.full_name
                        }
                    }
                }
            )
        except Exception as e:
            error_msg = getattr(e, "message", str(e))
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=error_msg or "Signup failed. Please try again."
            )

        auth_user = response.user

        if auth_user is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Signup failed. Email may already be in use."
            )

        try:
            supabase.table("users").upsert({
                "id": str(auth_user.id),
                "full_name": user.full_name,
                "email": user.email,
            }).execute()
        except Exception as exc:
            logger.exception("Failed to persist user profile after signup")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Account was created, but its profile could not be saved. Please try signing in or contact support.",
            ) from exc

        full_name = (auth_user.user_metadata or {}).get("full_name", user.full_name)

        # Issue our own JWT
        access_token = create_access_token(
            data={
                "sub": str(auth_user.id),
                "email": auth_user.email,
                "full_name": full_name,
            },
            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": str(auth_user.id),
                "full_name": full_name,
                "email": auth_user.email,
            },
        }

    @staticmethod
    def login(user: LoginRequest) -> dict:
        """
        Authenticate via Supabase Auth and return our own JWT.
        """
        try:
            response = supabase.auth.sign_in_with_password(
                {
                    "email": user.email,
                    "password": user.password
                }
            )
        except Exception as e:
            error_msg = getattr(e, "message", "Invalid email or password")
            if "email not confirmed" in str(error_msg).lower():
                if ENVIRONMENT == "development":
                    # In development, the password was verified by Supabase Auth,
                    # but the verification email was not clicked. Issue JWT token.
                    res = (
                        supabase.table("users")
                        .select("id, full_name, email")
                        .eq("email", user.email)
                        .maybe_single()
                        .execute()
                    )
                    if res and res.data:
                        u = res.data
                        full_name = u.get("full_name") or ""
                        access_token = create_access_token(
                            data={
                                "sub": str(u["id"]),
                                "email": u["email"],
                                "full_name": full_name,
                            },
                            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
                        )
                        return {
                            "access_token": access_token,
                            "token_type": "bearer",
                            "user": {
                                "id": str(u["id"]),
                                "full_name": full_name,
                                "email": u["email"],
                            },
                        }
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email not confirmed. Please check your inbox (or spam) for the confirmation link.",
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

        # Issue our own JWT
        access_token = create_access_token(
            data={
                "sub": str(auth_user.id),
                "email": auth_user.email,
                "full_name": full_name,
            },
            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": str(auth_user.id),
                "full_name": full_name,
                "email": auth_user.email,
            },
        }

    @staticmethod
    def get_me(user_id: str) -> dict:
        """
        Fetch the current user's profile from public.users table.
        """
        try:
            result = (
                supabase
                .table("users")
                .select("id, full_name, email, target_job_role, experience_level, streak_count")
                .eq("id", user_id)
                .maybe_single()
                .execute()
            )
        except Exception as exc:
            logger.exception("Failed to load user profile")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Unable to load user profile.",
            ) from exc

        if result.data is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User profile not found.",
            )
        return result.data