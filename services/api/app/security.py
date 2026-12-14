from __future__ import annotations

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.models import RefreshToken, User

password_hasher = PasswordHasher(type=Type.ID)


class AuthConfigurationError(RuntimeError):
    """Raised when authentication has no safe signing key configured."""


def signing_secret(settings: Settings) -> str:
    if settings.jwt_secret is None:
        raise AuthConfigurationError("JWT signing is not configured")
    secret = settings.jwt_secret.get_secret_value()
    if len(secret) < 32:
        raise AuthConfigurationError("JWT signing is not configured")
    if settings.jwt_algorithm not in {"HS256", "HS384", "HS512"}:
        raise AuthConfigurationError("JWT algorithm is not supported")
    return secret


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def _encode_token(
    user: User,
    settings: Settings,
    token_type: str,
    expires_at: datetime,
) -> str:
    secret = signing_secret(settings)
    issued_at = datetime.now(UTC)
    claims = {
        "sub": str(user.id),
        "tenant_id": str(user.id),
        "typ": token_type,
        "jti": secrets.token_urlsafe(24),
        "iat": issued_at,
        "exp": expires_at,
    }
    return jwt.encode(claims, secret, algorithm=settings.jwt_algorithm)


async def create_token_pair(
    session: AsyncSession,
    user: User,
    settings: Settings,
) -> tuple[str, str, datetime]:
    signing_secret(settings)
    now = datetime.now(UTC)
    access_expiry = now + timedelta(minutes=settings.access_token_ttl_minutes)
    refresh_expiry = now + timedelta(days=settings.refresh_token_ttl_days)
    access_token = _encode_token(user, settings, "access", access_expiry)
    refresh_token = _encode_token(user, settings, "refresh", refresh_expiry)
    session.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_refresh_token(refresh_token),
            expires_at=refresh_expiry,
        )
    )
    return access_token, refresh_token, refresh_expiry


def decode_token(
    token: str,
    settings: Settings,
    expected_type: str,
    *,
    verify_expiration: bool = True,
) -> dict[str, Any]:
    secret = signing_secret(settings)
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[settings.jwt_algorithm],
            options={
                "require": ["sub", "tenant_id", "typ", "jti", "iat", "exp"],
                "verify_exp": verify_expiration,
            },
        )
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    if payload.get("typ") != expected_type:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return payload


def unavailable_authentication() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Authentication is temporarily unavailable",
    )
