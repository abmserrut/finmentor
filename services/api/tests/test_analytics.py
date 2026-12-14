from __future__ import annotations

import json
import uuid
from decimal import Decimal
from pathlib import Path
from typing import Any

import httpx
import pytest

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
FIXTURES = json.loads(
    (REPOSITORY_ROOT / "packages/contracts/golden-fixtures.json").read_text(encoding="utf-8")
)["suites"]


async def authenticated_client(client: httpx.AsyncClient) -> dict[str, str]:
    registered = await client.post(
        "/api/v1/auth/register",
        json={
            "email": f"{uuid.uuid4().hex}@example.test",
            "password": "valid-password-123",
        },
    )
    assert registered.status_code == 201
    return {"Authorization": f"Bearer {registered.json()['access_token']}"}


def assert_subset(actual: dict[str, Any], expected: dict[str, Any]) -> None:
    for key, value in expected.items():
        if isinstance(value, dict):
            assert isinstance(actual.get(key), dict)
            assert_subset(actual[key], value)
        else:
            assert actual.get(key) == value, f"Unexpected {key}: {actual.get(key)!r}"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "fixture",
    [*FIXTURES["flatRatePayroll"], *FIXTURES["panamaPayroll"]],
    ids=lambda fixture: fixture["id"],
)
async def test_payroll_analytics_matches_golden_fixture(
    api_client: httpx.AsyncClient,
    fixture: dict[str, Any],
) -> None:
    assert (
        await api_client.post("/api/v1/analytics/payroll", json=fixture["input"])
    ).status_code == 401
    response = await api_client.post(
        "/api/v1/analytics/payroll",
        headers=await authenticated_client(api_client),
        json=fixture["input"],
    )
    assert response.status_code == 200, response.text
    assert_subset(response.json(), fixture["expected"])


@pytest.mark.asyncio
async def test_budget_analytics_matches_golden_period_fixture(
    api_client: httpx.AsyncClient,
) -> None:
    headers = await authenticated_client(api_client)
    fixture = FIXTURES["budgetPeriods"][0]
    profile = fixture["input"]["profile"]
    profile_update = await api_client.put(
        "/api/v1/profile",
        headers=headers,
        json={
            "mode": profile["mode"],
            "region": profile["region"],
            "countryCode": profile["countryCode"],
            "currency": profile["currency"],
            "payCycle": profile["payCycle"],
            "incomePerCycleCents": 68000,
            "liquidSavingsCents": 115000,
            "householdSize": profile["householdSize"],
            "payrollConfigJson": {
                "businessTaxReserveRate": 0,
                "subscriptions": fixture["input"]["subscriptions"],
            },
        },
    )
    assert profile_update.status_code == 200

    for source in fixture["input"]["transactions"]:
        response = await api_client.post(
            "/api/v1/transactions",
            headers=headers,
            json={
                "date": source["date"],
                "amountCents": int(Decimal(source["amount"]) * 100),
                "currency": "USD",
                "type": source["type"],
                "category": source["category"],
                "description": source["id"],
            },
        )
        assert response.status_code == 201, response.text

    response = await api_client.get(
        "/api/v1/analytics/budget-summary",
        headers=headers,
        params={"period": fixture["input"]["period"]},
    )
    assert response.status_code == 200, response.text
    assert_subset(response.json(), fixture["expected"])


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "fixture",
    FIXTURES["debtPayoff"],
    ids=lambda fixture: fixture["id"],
)
async def test_debt_analytics_matches_golden_fixture(
    api_client: httpx.AsyncClient,
    fixture: dict[str, Any],
) -> None:
    headers = await authenticated_client(api_client)
    for source in fixture["input"]["debts"]:
        response = await api_client.post(
            "/api/v1/debts",
            headers=headers,
            json={
                "label": source["id"],
                "category": "personal_loan",
                "balanceCents": int(Decimal(source["balance"]) * 100),
                "aprBps": int(source["apr"] * 100),
                "minPaymentCents": int(Decimal(source["minPayment"]) * 100),
            },
        )
        assert response.status_code == 201, response.text

    response = await api_client.post(
        "/api/v1/analytics/debt-payoff",
        headers=headers,
        json={
            "extraMonthlyPaymentCents": int(Decimal(fixture["input"]["extraMonthlyPayment"]) * 100)
        },
    )
    assert response.status_code == 200, response.text
    assert_subset(response.json(), fixture["expected"])
