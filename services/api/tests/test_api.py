from __future__ import annotations

import httpx
import pytest
from pydantic import SecretStr

from app.config import Settings
from app.main import create_app


@pytest.mark.asyncio
async def test_health_reports_rust_core() -> None:
    app = create_app(Settings())
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.get("/api/v1/health")
    await app.state.engine.dispose()

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "finmentor-api",
        "rust_core": True,
    }
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"


@pytest.mark.asyncio
async def test_ready_queries_postgres(migrated_database: str) -> None:
    app = create_app(Settings(database_url=SecretStr(migrated_database)))
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.get("/api/v1/ready")
    await app.state.engine.dispose()

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "finmentor-api"}


@pytest.mark.asyncio
async def test_ready_failure_is_generic_and_does_not_leak_secrets() -> None:
    secret = "must-not-appear-in-response"
    failed_database = f"postgresql+asyncpg://api_user:{secret}@127.0.0.1:1/finmentor_test"
    app = create_app(
        Settings(
            database_url=SecretStr(failed_database),
        )
    )
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.get("/api/v1/ready")
    await app.state.engine.dispose()

    assert response.status_code == 503
    assert response.json() == {"detail": "Service temporarily unavailable"}
    assert secret not in response.text
