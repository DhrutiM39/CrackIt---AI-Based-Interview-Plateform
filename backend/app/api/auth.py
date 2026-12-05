from fastapi import APIRouter, Depends, Request, status

from app.core.rate_limit import LOGIN_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import get_current_user, require_admin
from app.database.supabase import supabase
from app.schemas.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MeResponse,
    ResetPasswordRequest,
    SignupRequest,
    TokenResponse,
)
from app.services.audit_service import get_client_ip, log_security_event
from app.services.auth_service import AuthService

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.post(
    "/signup",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
    dependencies=[Depends(rate_limit(LOGIN_REQUESTS_PER_MINUTE, 60, scope="auth_signup"))],
)
def signup(user: SignupRequest, request: Request):
    return AuthService.signup(
        user,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login and receive an access token",
    dependencies=[Depends(rate_limit(LOGIN_REQUESTS_PER_MINUTE, 60, scope="auth_login"))],
)
def login(user: LoginRequest, request: Request):
    return AuthService.login(
        user,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post(
    "/forgot-password",
    summary="Request a password reset email",
    dependencies=[Depends(rate_limit(5, 60, scope="auth_forgot_password"))],
)
def forgot_password(body: ForgotPasswordRequest, request: Request):
    return AuthService.forgot_password(
        body.email,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post(
    "/reset-password",
    summary="Reset password with a recovery token",
    dependencies=[Depends(rate_limit(5, 60, scope="auth_reset_password"))],
)
def reset_password(body: ResetPasswordRequest, request: Request):
    return AuthService.reset_password(
        body.access_token,
        body.new_password,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post(
    "/change-password",
    summary="Change password for the currently authenticated user",
    dependencies=[Depends(rate_limit(5, 60, scope="auth_change_password"))],
)
def change_password(
    body: ChangePasswordRequest,
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    return AuthService.change_password(
        user_id=current_user["sub"],
        email=current_user.get("email", ""),
        current_password=body.current_password,
        new_password=body.new_password,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.get(
    "/me",
    response_model=MeResponse,
    summary="Get the currently authenticated user's profile",
)
def get_me(current_user: dict = Depends(get_current_user)):
    """Protected route — requires valid JWT in Authorization header."""
    user_id: str = current_user["sub"]
    return AuthService.get_me(user_id)


@router.get(
    "/admin/audit-logs",
    summary="Admin-only security audit logs",
)
def get_audit_logs(
    request: Request,
    current_user: dict = Depends(require_admin),
):
    """Fetch recent security audit logs (admin only)."""
    log_security_event(
        "admin_view_audit_logs",
        user_id=current_user["sub"],
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        resource_type="security_audit_logs",
    )
    res = (
        supabase.table("security_audit_logs")
        .select("id, user_id, action, resource_type, resource_id, ip_address, created_at")
        .order("created_at", desc=True)
        .limit(100)
        .execute()
    )
    return res.data or []
