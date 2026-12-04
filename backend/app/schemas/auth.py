import re
from typing import Optional

from pydantic import BaseModel, EmailStr, field_validator


class SignupRequest(BaseModel):
    full_name: str
    email: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def validate_password(cls, password: str) -> str:
        if len(password) < 8:
            raise ValueError("Password must be at least 8 characters.")
        if not re.search(r"[a-zA-Z]", password):
            raise ValueError("Password must contain a letter.")
        if not re.search(r"\d", password):
            raise ValueError("Password must contain a number.")
        return password


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: EmailStr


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