from __future__ import annotations

import uuid

import httpx
import pytest
from pydantic import SecretStr

from app.config import Settings
from app.main import create_app


def register_payload(email: str | None = None) -> dict[str, str]:
    return {
        "email": email or f"{uuid.uuid4().hex}@example.test",
        "password": "valid-password-123",
        "display_name": "Test User",
    }


@pytest.mark.asyncio
async def test_register_duplicate_weak_password_and_login(api_client: httpx.AsyncClient) -> None:
    payload = register_payload("  Test.User@Example.Test ")
    registered = await api_client.post("/api/v1/auth/register", json=payload)
    assert registered.status_code == 201
    assert registered.json()["user"]["email"] == "test.user@example.test"
    assert (await api_client.post("/api/v1/auth/register", json=payload)).status_code == 409
    assert (
        await api_client.post(
            "/api/v1/auth/register",
            json={**register_payload(), "password": "short"},
        )
    ).status_code == 422

    login = await api_client.post(
        "/api/v1/auth/login",
        json={"email": payload["email"], "password": payload["password"]},
    )
    assert login.status_code == 200
    assert (
        await api_client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {login.json()['access_token']}"},
        )
    ).status_code == 200
    assert (
        await api_client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": "wrong-password"},
        )
    ).json()["detail"] == "Invalid credentials"


@pytest.mark.asyncio
async def test_refresh_rotation_replay_revokes_all_tokens(
    api_client: httpx.AsyncClient,
) -> None:
    registered = await api_client.post(
        "/api/v1/auth/register",
        json=register_payload(),
    )
    initial = registered.json()
    assert (
        await api_client.get(
            "/api/v1/profile",
            headers={"Authorization": f"Bearer {initial['refresh_token']}"},
        )
    ).status_code == 401

    rotated_response = await api_client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": initial["refresh_token"]},
    )
    assert rotated_response.status_code == 200
    rotated = rotated_response.json()
    assert rotated["refresh_token"] != initial["refresh_token"]

    replay = await api_client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": initial["refresh_token"]},
    )
    assert replay.status_code == 401
    assert (
        await api_client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": rotated["refresh_token"]},
        )
    ).status_code == 401


@pytest.mark.asyncio
async def test_logout_revokes_refresh_token(api_client: httpx.AsyncClient) -> None:
    registered = await api_client.post(
        "/api/v1/auth/register",
        json=register_payload(),
    )
    refresh_token = registered.json()["refresh_token"]
    response = await api_client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": refresh_token},
    )
    assert response.status_code == 204
    assert (
        await api_client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": refresh_token},
        )
    ).status_code == 401


@pytest.mark.asyncio
@pytest.mark.parametrize("secret", [None, "too-short"])
async def test_authentication_fails_closed_without_a_valid_secret(secret: str | None) -> None:
    settings = Settings(
        jwt_secret=SecretStr(secret) if secret is not None else None,
    )
    app = create_app(settings)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        response = await client.post(
            "/api/v1/auth/register",
            json=register_payload(),
        )
    await app.state.engine.dispose()
    assert response.status_code == 503
    assert "secret" not in response.text.lower()
