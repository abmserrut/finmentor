from __future__ import annotations

import json
from datetime import date
from decimal import Decimal
from typing import Annotated

import finmentor_core
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.dependencies import CurrentUser
from app.models import Budget, Debt, Profile, Transaction
from app.money import cents_to_decimal_string
from app.schemas.analytics import DebtPayoffRequest, PayrollRequest

router = APIRouter(prefix="/api/v1/analytics", tags=["analytics"])
SessionDep = Annotated[AsyncSession, Depends(get_session)]


def _core_result(result: str) -> dict[str, object]:
    value = json.loads(result)
    if not isinstance(value, dict):
        raise HTTPException(status_code=422, detail="Invalid calculation input")
    return value


@router.get("/budget-summary")
async def budget_summary(
    user: CurrentUser,
    session: SessionDep,
    period: Annotated[
        str,
        Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    ],
) -> dict[str, object]:
    profile = await session.scalar(select(Profile).where(Profile.tenant_id == user.id))
    if profile is None:
        raise HTTPException(status_code=404, detail="Resource not found")

    year, month = (int(part) for part in period.split("-"))
    start = date(year, month, 1)
    end = date(year + (month == 12), 1 if month == 12 else month + 1, 1)
    transactions = await session.scalars(
        select(Transaction)
        .where(
            Transaction.tenant_id == user.id,
            Transaction.tx_date >= start,
            Transaction.tx_date < end,
        )
        .order_by(Transaction.tx_date, Transaction.created_at, Transaction.id)
    )
    budgets = await session.scalars(
        select(Budget)
        .where(Budget.tenant_id == user.id, Budget.period == period)
        .order_by(Budget.category, Budget.id)
    )
    budget_rows = [
        {
            "period": item.period,
            "category": item.category,
            "limitCents": item.limit_cents,
        }
        for item in budgets
    ]
    profile_config = profile.payroll_config_json or {}
    subscriptions = profile_config.get("subscriptions", [])
    if not isinstance(subscriptions, list):
        subscriptions = []
    input_payload = {
        "period": period,
        "profile": {
            "mode": profile.mode,
            "region": profile.region,
            "countryCode": profile.country_code,
            "currency": profile.currency,
            "payCycle": profile.pay_cycle,
            "incomePerCycle": cents_to_decimal_string(profile.income_per_cycle_cents),
            "liquidSavings": cents_to_decimal_string(profile.liquid_savings_cents),
            "householdSize": profile.household_size,
            "businessTaxReserveRate": str(profile_config.get("businessTaxReserveRate", "0")),
        },
        "subscriptions": subscriptions,
        "budgets": budget_rows,
        "transactions": [
            {
                "id": str(item.id),
                "date": item.tx_date.isoformat(),
                "amount": cents_to_decimal_string(item.amount_cents),
                "type": item.tx_type,
                "category": item.category,
            }
            for item in transactions
        ],
    }
    try:
        return _core_result(
            finmentor_core.compute_budget_summary(json.dumps(input_payload, separators=(",", ":")))
        )
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Invalid budget calculation input") from exc


@router.post("/payroll")
async def payroll(payload: PayrollRequest, _user: CurrentUser) -> dict[str, object]:
    serialized = payload.model_dump_json(by_alias=True, exclude_none=True)
    try:
        return _core_result(finmentor_core.compute_payroll(serialized))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Invalid payroll input") from exc


@router.post("/debt-payoff")
async def debt_payoff(
    payload: DebtPayoffRequest,
    user: CurrentUser,
    session: SessionDep,
) -> dict[str, object]:
    debts = await session.scalars(
        select(Debt).where(Debt.tenant_id == user.id).order_by(Debt.created_at, Debt.id)
    )
    input_payload = {
        "debts": [
            {
                "id": str(debt.id),
                "balance": cents_to_decimal_string(debt.balance_cents),
                "apr": format(Decimal(debt.apr_bps) / Decimal(100), "f"),
                "minPayment": cents_to_decimal_string(debt.min_payment_cents),
            }
            for debt in debts
        ],
        "extraMonthlyPayment": cents_to_decimal_string(payload.extra_monthly_payment_cents),
    }
    try:
        return _core_result(
            finmentor_core.simulate_debt_payoff(json.dumps(input_payload, separators=(",", ":")))
        )
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Invalid debt calculation input") from exc
