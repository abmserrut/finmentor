from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from argon2 import PasswordHasher, Type
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.db import get_session
from app.dependencies import CurrentUser
from app.models import AuditLog, Profile, RefreshToken, User
from app.schemas.auth import LoginRequest, LogoutRequest, RefreshRequest, RegisterRequest
from app.security import (
    AuthConfigurationError,
    create_token_pair,
    decode_token,
    hash_refresh_token,
    signing_secret,
    unavailable_authentication,
    verify_password,
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
password_hasher = PasswordHasher(type=Type.ID)
SessionDep = Annotated[AsyncSession, Depends(get_session)]


def _user_summary(user: User, profile: Profile) -> dict[str, str]:
    return {
        "id": str(user.id),
        "email": user.email,
        "display_name": profile.display_name,
    }


def _invalid_credentials() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _require_auth_config(request: Request) -> None:
    try:
        signing_secret(request.app.state.settings)
    except AuthConfigurationError as exc:
        raise unavailable_authentication() from exc


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    request: Request,
    session: SessionDep,
) -> dict[str, object]:
    _require_auth_config(request)
    password_hash = await run_in_threadpool(password_hasher.hash, payload.password)
    user = User(email=payload.email, password_hash=password_hash)
    session.add(user)
    try:
        await session.flush()
        profile = Profile(
            user_id=user.id,
            tenant_id=user.id,
            display_name=payload.display_name,
            mode="salaried",
            region="en-US",
            country_code="US",
            language="en",
            currency="USD",
            pay_cycle="monthly_12",
            household_size=1,
            income_per_cycle_cents=0,
            liquid_savings_cents=0,
            local_only=True,
            ai_enabled=False,
            payroll_config_json={},
        )
        session.add(profile)
        session.add(
            AuditLog(
                tenant_id=user.id,
                actor_user_id=user.id,
                event_type="user.registered",
                resource_type="user",
                resource_id=str(user.id),
                metadata_json={},
            )
        )
        access_token, refresh_token, _ = await create_token_pair(
            session,
            user,
            request.app.state.settings,
        )
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        if getattr(exc.orig, "sqlstate", None) == "23505":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email is already registered",
            ) from exc
        raise

    return {
        "user": _user_summary(user, profile),
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


@router.post("/login")
async def login(
    payload: LoginRequest,
    request: Request,
    session: SessionDep,
) -> dict[str, object]:
    _require_auth_config(request)
    user = await session.scalar(select(User).where(User.email == payload.email))
    if (
        user is None
        or not user.is_active
        or not await run_in_threadpool(verify_password, payload.password, user.password_hash)
    ):
        raise _invalid_credentials()

    profile = await session.scalar(select(Profile).where(Profile.tenant_id == user.id))
    if profile is None:
        raise _invalid_credentials()

    session.add(
        AuditLog(
            tenant_id=user.id,
            actor_user_id=user.id,
            event_type="user.logged_in",
            resource_type="user",
            resource_id=str(user.id),
            metadata_json={},
        )
    )
    access_token, refresh_token, _ = await create_token_pair(
        session,
        user,
        request.app.state.settings,
    )
    await session.commit()
    return {
        "user": _user_summary(user, profile),
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


@router.post("/refresh")
async def refresh(
    payload: RefreshRequest,
    request: Request,
    session: SessionDep,
) -> dict[str, str]:
    settings = request.app.state.settings
    try:
        claims = decode_token(
            payload.refresh_token,
            settings,
            "refresh",
            verify_expiration=False,
        )
    except AuthConfigurationError as exc:
        raise unavailable_authentication() from exc
    try:
        user_id = UUID(claims["sub"])
        tenant_id = UUID(claims["tenant_id"])
    except (KeyError, TypeError, ValueError) as exc:
        raise _invalid_credentials() from exc
    token_hash = hash_refresh_token(payload.refresh_token)
    stored_token = await session.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash).with_for_update()
    )
    user = await session.scalar(select(User).where(User.id == user_id))
    if stored_token is None or user is None or not user.is_active or user.id != tenant_id:
        raise _invalid_credentials()

    now = datetime.now(UTC)
    if stored_token.revoked_at is not None:
        await session.execute(
            update(RefreshToken)
            .where(
                RefreshToken.user_id == user.id,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        await session.commit()
        raise _invalid_credentials()
    if stored_token.expires_at <= now or claims.get("exp", 0) <= now.timestamp():
        raise _invalid_credentials()

    stored_token.revoked_at = now
    access_token, refresh_token, _ = await create_token_pair(session, user, settings)
    await session.commit()
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    payload: LogoutRequest,
    request: Request,
    session: SessionDep,
) -> None:
    settings = request.app.state.settings
    try:
        claims = decode_token(
            payload.refresh_token,
            settings,
            "refresh",
            verify_expiration=False,
        )
    except AuthConfigurationError as exc:
        raise unavailable_authentication() from exc
    try:
        user_id = UUID(claims["sub"])
        tenant_id = UUID(claims["tenant_id"])
    except (KeyError, TypeError, ValueError) as exc:
        raise _invalid_credentials() from exc

    token_hash = hash_refresh_token(payload.refresh_token)
    stored_token = await session.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash).with_for_update()
    )
    if (
        stored_token is None
        or stored_token.revoked_at is not None
        or stored_token.expires_at <= datetime.now(UTC)
    ):
        raise _invalid_credentials()
    user = await session.scalar(select(User).where(User.id == user_id))
    if user is None or not user.is_active or user.id != tenant_id:
        raise _invalid_credentials()

    stored_token.revoked_at = datetime.now(UTC)
    session.add(
        AuditLog(
            tenant_id=user.id,
            actor_user_id=user.id,
            event_type="user.logged_out",
            resource_type="user",
            resource_id=str(user.id),
            metadata_json={},
        )
    )
    await session.commit()


@router.get("/me")
async def me(
    user: CurrentUser,
    session: SessionDep,
) -> dict[str, object]:
    profile = await session.scalar(select(Profile).where(Profile.tenant_id == user.id))
    return {
        "id": str(user.id),
        "email": user.email,
        "display_name": profile.display_name if profile else "",
        "profile": (
            {
                "id": str(profile.id),
                "user_id": str(profile.user_id),
                "tenant_id": str(profile.tenant_id),
                "display_name": profile.display_name,
                "mode": profile.mode,
                "region": profile.region,
                "country_code": profile.country_code,
                "language": profile.language,
                "currency": profile.currency,
                "pay_cycle": profile.pay_cycle,
                "household_size": profile.household_size,
                "income_per_cycle_cents": profile.income_per_cycle_cents,
                "liquid_savings_cents": profile.liquid_savings_cents,
                "local_only": profile.local_only,
                "ai_enabled": profile.ai_enabled,
            }
            if profile
            else None
        ),
    }
