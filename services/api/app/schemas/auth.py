from __future__ import annotations

from pydantic import Field, field_validator

from app.schemas.common import ProfileSummary, WriteModel, validate_email


class RegisterRequest(WriteModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=10, max_length=1024)
    display_name: str = Field(default="", max_length=120)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return validate_email(value)


class LoginRequest(WriteModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=1024)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return validate_email(value)


class RefreshRequest(WriteModel):
    refresh_token: str = Field(min_length=1, max_length=8192)


class LogoutRequest(RefreshRequest):
    pass


class AuthUser(WriteModel):
    id: str
    email: str
    display_name: str


class TokenPair(WriteModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class AuthResponse(TokenPair):
    user: AuthUser


class CurrentUserResponse(AuthUser):
    profile: ProfileSummary | None
