import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

import finmentor_core
from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.db import create_database_engine, create_session_factory, get_session
from app.routers.analytics import router as analytics_router
from app.routers.auth import router as auth_router
from app.routers.backup import router as backup_router
from app.routers.crud import router as crud_router
from app.routers.tutor import router as tutor_router
from app.tutor.rate_limit import SlidingWindowRateLimiter

logger = logging.getLogger(__name__)
api_router = APIRouter(prefix="/api/v1")


@api_router.get("/health")
async def health() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "service": "finmentor-api",
        "rust_core": finmentor_core is not None,
    }


@api_router.get("/ready", response_model=None)
async def ready(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> dict[str, str] | JSONResponse:
    try:
        await session.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError, TimeoutError) as exc:
        logger.warning("Readiness database check failed (%s)", type(exc).__name__)
        return JSONResponse(
            status_code=503,
            content={"detail": "Service temporarily unavailable"},
        )
    return {"status": "ok", "service": "finmentor-api"}


def create_app(settings: Settings | None = None) -> FastAPI:
    app_settings = settings or Settings()
    engine = create_database_engine(app_settings.database_url.get_secret_value())
    session_factory = create_session_factory(engine)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        await engine.dispose()

    app = FastAPI(title="FinMentor API", lifespan=lifespan)
    app.state.settings = app_settings
    app.state.engine = engine
    app.state.session_factory = session_factory
    app.state.tutor_rate_limiter = SlidingWindowRateLimiter(
        app_settings.tutor_rate_limit_per_minute,
        app_settings.tutor_rate_limit_per_day,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        return response

    @app.exception_handler(SQLAlchemyError)
    async def database_error_handler(_: Request, exc: SQLAlchemyError) -> JSONResponse:
        logger.warning("Database request failed (%s)", type(exc).__name__)
        return JSONResponse(
            status_code=503,
            content={"detail": "Service temporarily unavailable"},
        )

    @app.exception_handler(Exception)
    async def internal_error_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.error("API request failed (%s)", type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error"},
        )

    app.include_router(api_router)
    app.include_router(auth_router)
    app.include_router(crud_router)
    app.include_router(analytics_router)
    app.include_router(backup_router)
    app.include_router(tutor_router)
    return app


app = create_app()
