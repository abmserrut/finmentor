from __future__ import annotations

import json
import uuid

import httpx
import pytest


@pytest.mark.asyncio
async def test_backup_import_preserves_exact_cents_and_deduplicates_dates(
    api_client: httpx.AsyncClient,
) -> None:
    registered = await api_client.post(
        "/api/v1/auth/register",
        json={
            "email": f"{uuid.uuid4().hex}@example.test",
            "password": "valid-password-123",
        },
    )
    headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
    state = {
        "schemaVersion": 1,
        "hasEnteredWorkspace": True,
        "activePersonaId": "backup-persona",
        "profile": {
            "id": "profile-1",
            "name": "Backup User",
            "roleLabel": "Employee",
            "language": "es",
            "mode": "salaried",
            "region": "es-PA",
            "countryCode": "PA",
            "currency": "USD",
            "payCycle": "quincenal",
            "householdSize": 2,
            "age": 34,
            "incomePerCycle": "1234.565",
            "payroll": None,
            "liquidSavings": "987.655",
            "businessTaxReserveRate": "0",
            "gigInputs": {
                "grossMonthly": "0",
                "fuelMonthly": "0",
                "maintenanceMonthly": "0",
                "platformFeePct": "0",
            },
            "privacySettings": {"localOnly": True, "aiEnabled": False},
            "tourCompleted": True,
        },
        "transactions": [
            {
                "id": "tx-a",
                "date": "13/12/2026",
                "description": "  Super 99   Albrook ",
                "amount": "14.505",
                "type": "expense",
                "category": "essentials_grocery",
                "wallet": "personal",
                "accountId": "account-1",
            },
            {
                "id": "tx-b",
                "date": "2026-12-13",
                "description": "super 99 albrook",
                "amount": "14.51",
                "type": "expense",
                "category": "essentials_grocery",
                "wallet": "personal",
                "accountId": "account-1",
            },
        ],
        "debts": [
            {
                "id": "debt-1",
                "label": "Card",
                "category": "credit_card",
                "balance": "123.455",
                "apr": "12.5",
                "minPayment": "10.005",
            }
        ],
        "subscriptions": [],
        "challengeProgress": {},
        "completedMicroMissions": [],
        "lastUpdatedIso": "2026-12-13T10:00:00.000Z",
        "accounts": [
            {
                "id": "account-1",
                "name": "Checking",
                "accountType": "checking",
                "currency": "USD",
                "balanceCents": 12345,
            }
        ],
        "budgets": [
            {
                "period": "2026-12",
                "category": "essentials_grocery",
                "limitCents": 50000,
            }
        ],
    }
    payload = {
        "exportedAt": "2026-12-13T10:00:00.000Z",
        "schemaVersion": "1.0.0",
        "data": {
            "id": "snapshot-1",
            "createdAtIso": "2026-12-13T10:00:00.000Z",
            "reason": "manual",
            "personaName": "Backup User",
            "currency": "USD",
            "transactionCount": 2,
            "state": state,
        },
    }

    response = await api_client.post(
        "/api/v1/import/backup",
        headers=headers,
        content=json.dumps(payload),
    )
    assert response.status_code == 200, response.text
    assert response.json() == {
        "status": "imported",
        "accounts": 1,
        "transactions": 1,
        "duplicates": 1,
        "debts": 1,
        "budgets": 1,
    }

    transactions = await api_client.get("/api/v1/transactions", headers=headers)
    assert len(transactions.json()) == 1
    transaction = transactions.json()[0]
    assert transaction["amountCents"] == 1451
    assert transaction["txDate"] == "2026-12-13"
    assert transaction["accountId"] is not None
    assert transaction["dedupeFingerprint"] == ("2026-12-13|expense|14.51|super 99 albrook")

    debts = await api_client.get("/api/v1/debts", headers=headers)
    assert debts.json()[0]["balanceCents"] == 12346
    assert debts.json()[0]["minPaymentCents"] == 1001
    profile = await api_client.get("/api/v1/profile", headers=headers)
    assert profile.json()["incomePerCycleCents"] == 123457
    assert profile.json()["liquidSavingsCents"] == 98766
