from __future__ import annotations

import logging
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.db import get_session
from app.dependencies import bearer_scheme
from app.models import AuditLog, Profile, User
from app.schemas.tutor import (
    TutorAskRequest,
    TutorAskResponse,
    TutorStatusResponse,
)
from app.security import (
    AuthConfigurationError,
    decode_token,
    unavailable_authentication,
)
from app.tutor import get_tool_definitions, load_knowledge_corpus
from app.tutor.orchestrator import orchestrate_tutor_ask
from app.tutor.providers import configured_cloud_provider
from app.tutor.rate_limit import SlidingWindowRateLimiter, rate_limit_key

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/tutor", tags=["tutor"])
SessionDep = Annotated[AsyncSession, Depends(get_session)]


def _invalid_credentials() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_optional_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    session: SessionDep,
) -> User | None:
    """Resolve an optional bearer token without requiring authentication."""

    if credentials is None:
        return None
    if credentials.scheme.lower() != "bearer":
        raise _invalid_credentials()
    try:
        claims = decode_token(
            credentials.credentials,
            request.app.state.settings,
            "access",
        )
        user_id = UUID(claims["sub"])
        tenant_id = UUID(claims["tenant_id"])
    except AuthConfigurationError as exc:
        raise unavailable_authentication() from exc
    except (KeyError, TypeError, ValueError) as exc:
        raise _invalid_credentials() from exc

    user = await session.scalar(select(User).where(User.id == user_id))
    if user is None or not user.is_active or user.id != tenant_id:
        raise _invalid_credentials()
    return user


OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def _get_rate_limiter(request: Request, settings: Settings) -> SlidingWindowRateLimiter:
    limiter = getattr(request.app.state, "tutor_rate_limiter", None)
    if limiter is None:
        limiter = SlidingWindowRateLimiter(
            settings.tutor_rate_limit_per_minute,
            settings.tutor_rate_limit_per_day,
        )
        request.app.state.tutor_rate_limiter = limiter
    return limiter


def _tool_names() -> list[str]:
    names: list[str] = []
    for definition in get_tool_definitions():
        function = definition.get("function")
        if not isinstance(function, dict):
            continue
        name = function.get("name")
        if isinstance(name, str) and name:
            names.append(name)
    return names


@router.get("/status", response_model=TutorStatusResponse)
async def tutor_status(request: Request) -> TutorStatusResponse:
    settings: Settings = request.app.state.settings
    resolved_cloud = configured_cloud_provider(settings)
    configured_cloud = settings.tutor_cloud_provider.strip().lower() or "none"
    cloud_provider = resolved_cloud if configured_cloud == "auto" else configured_cloud
    return TutorStatusResponse(
        mode=settings.tutor_mode,
        cloud_provider_configured=resolved_cloud != "none",
        cloud_provider=cloud_provider,
        ollama_model_configured=bool(settings.ollama_model.strip()),
        ollama_model=settings.ollama_model,
        rate_limit_per_minute=settings.tutor_rate_limit_per_minute,
        rate_limit_per_day=settings.tutor_rate_limit_per_day,
        tools=_tool_names(),
        knowledge_entries=len(load_knowledge_corpus()),
    )


@router.post("/ask", response_model=TutorAskResponse)
async def ask_tutor(
    payload: TutorAskRequest,
    request: Request,
    session: SessionDep,
    user: OptionalUser,
) -> TutorAskResponse:
    settings: Settings = request.app.state.settings
    limiter = _get_rate_limiter(request, settings)
    client_host = request.client.host if request.client is not None else None
    key = rate_limit_key(user.id if user is not None else None, client_host)
    decision = await limiter.check(key)
    if not decision.allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Tutor rate limit exceeded",
            headers={"Retry-After": str(max(1, decision.retry_after_seconds))},
        )

    profile: Profile | None = None
    if user is not None:
        profile = await session.scalar(select(Profile).where(Profile.tenant_id == user.id))

    transport = getattr(request.app.state, "tutor_http_transport", None)
    response = await orchestrate_tutor_ask(
        payload,
        settings,
        profile=profile,
        http_transport=transport,
    )

    if user is not None:
        metadata: dict[str, Any] = {
            "source": response.source,
            "lang": payload.lang,
            "region": payload.region,
            "local_only_enforced": response.local_only_enforced,
            "redacted_count": response.redacted_count,
            "citation_ids": [citation.id for citation in response.citations],
            "tool_names": [tool.name for tool in response.tool_results],
            "tool_count": len(response.tool_results),
            "warning_flag": response.warning_flag,
            "latency_ms": response.latency_ms,
            "use_local_llm": payload.use_local_llm,
            "profile_local_only": profile.local_only if profile is not None else None,
            "profile_ai_enabled": profile.ai_enabled if profile is not None else None,
        }
        session.add(
            AuditLog(
                tenant_id=user.id,
                actor_user_id=user.id,
                event_type="tutor.ask",
                resource_type="tutor",
                resource_id=None,
                metadata_json=metadata,
            )
        )
        try:
            await session.commit()
        except SQLAlchemyError:
            await session.rollback()
            logger.warning("Tutor audit metadata write failed")
    return response
