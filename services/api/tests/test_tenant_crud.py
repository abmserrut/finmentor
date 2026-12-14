from __future__ import annotations

import uuid

import httpx
import pytest


async def register_user(client: httpx.AsyncClient) -> tuple[str, str]:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": f"{uuid.uuid4().hex}@example.test",
            "password": "valid-password-123",
        },
    )
    assert response.status_code == 201
    result = response.json()
    return result["user"]["id"], result["access_token"]


@pytest.mark.asyncio
async def test_tenant_scoped_crud_and_sql_injection_strings_are_data(
    api_client: httpx.AsyncClient,
) -> None:
    tenant_a_id, token_a = await register_user(api_client)
    _, token_b = await register_user(api_client)
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}
    injection = "'; DROP TABLE users; --"

    account_response = await api_client.post(
        "/api/v1/accounts",
        headers=headers_a,
        json={
            "name": injection,
            "accountType": "checking",
            "currency": "USD",
            "balanceCents": 123456,
        },
    )
    assert account_response.status_code == 201
    account = account_response.json()
    assert account["name"] == injection
    assert account["tenantId"] == tenant_a_id
    assert (await api_client.get("/api/v1/accounts", headers=headers_b)).json() == []
    assert (
        await api_client.patch(
            f"/api/v1/accounts/{account['id']}",
            headers=headers_b,
            json={"name": "stolen"},
        )
    ).status_code == 404
    assert (
        await api_client.delete(
            f"/api/v1/accounts/{account['id']}",
            headers=headers_b,
        )
    ).status_code == 404

    transaction = await api_client.post(
        "/api/v1/transactions",
        headers=headers_a,
        json={
            "accountId": account["id"],
            "date": "2026-12-13",
            "description": injection,
            "amountCents": 789,
            "currency": "USD",
            "type": "expense",
            "category": "essentials_grocery",
            "wallet": "personal",
        },
    )
    assert transaction.status_code == 201
    assert transaction.json()["description"] == injection
    assert (
        await api_client.delete(
            f"/api/v1/transactions/{transaction.json()['id']}",
            headers=headers_b,
        )
    ).status_code == 404
    cross_tenant_transaction = await api_client.post(
        "/api/v1/transactions",
        headers=headers_b,
        json={
            "accountId": account["id"],
            "date": "2026-12-13",
            "description": "Cross-tenant reference",
            "amountCents": 100,
            "currency": "USD",
            "type": "expense",
            "category": "essentials_grocery",
        },
    )
    assert cross_tenant_transaction.status_code == 404

    debt = await api_client.post(
        "/api/v1/debts",
        headers=headers_a,
        json={
            "label": injection,
            "category": "credit_card",
            "balanceCents": 10000,
            "aprBps": 1250,
            "minPaymentCents": 500,
        },
    )
    assert debt.status_code == 201
    assert debt.json()["label"] == injection
    assert (await api_client.get("/api/v1/debts", headers=headers_b)).json() == []
    assert (
        await api_client.patch(
            f"/api/v1/debts/{debt.json()['id']}",
            headers=headers_b,
            json={"label": "stolen"},
        )
    ).status_code == 404
    assert (
        await api_client.delete(
            f"/api/v1/debts/{debt.json()['id']}",
            headers=headers_b,
        )
    ).status_code == 404

    budget = await api_client.put(
        "/api/v1/budgets",
        headers=headers_a,
        json={"period": "2026-12", "category": injection, "limitCents": 1000},
    )
    assert budget.status_code == 200
    assert (await api_client.get("/api/v1/budgets", headers=headers_b)).json() == []
    assert (
        await api_client.delete(
            f"/api/v1/budgets/{budget.json()['id']}",
            headers=headers_b,
        )
    ).status_code == 404

    invalid_write = await api_client.post(
        "/api/v1/accounts",
        headers=headers_a,
        json={
            "name": "Attempt to assign tenant",
            "accountType": "checking",
            "currency": "USD",
            "balanceCents": 0,
            "tenantId": "00000000-0000-0000-0000-000000000000",
        },
    )
    assert invalid_write.status_code == 422
