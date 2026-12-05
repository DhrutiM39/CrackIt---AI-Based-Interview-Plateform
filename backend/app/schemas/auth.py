from typing import Optional

from pydantic import BaseModel, EmailStr, field_validator

from app.core.security import validate_password_strength


class SignupRequest(BaseModel):
    full_name: str
    email: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def check_password_policy(cls, value: str) -> str:
        return validate_password_strength(value)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    access_token: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_password_policy(cls, value: str) -> str:
        return validate_password_strength(value)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def check_new_password_policy(cls, value: str) -> str:
        return validate_password_strength(value)


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    role: str = "user"
    is_verified: bool = False


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class MeResponse(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    target_job_role: Optional[str] = None
    experience_level: Optional[str] = None
    streak_count: int = 0
    role: str = "user"
    is_verified: bool = False
