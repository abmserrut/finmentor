from __future__ import annotations

import json
import re
import uuid
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Annotated, Any

import finmentor_core
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.dependencies import CurrentUser
from app.models import Account, AuditLog, Budget, Debt, Profile, Transaction
from app.money import cents_to_decimal_string, decimal_to_cents
from app.schemas.backup import (
    BackupEnvelope,
    BackupPayload,
    BackupState,
    StateSnapshot,
)

router = APIRouter(prefix="/api/v1/import", tags=["import"])
SessionDep = Annotated[AsyncSession, Depends(get_session)]
BACKUP_MAX_BYTES = 5 * 1024 * 1024
backup_adapter = TypeAdapter(BackupPayload)


def _extract_state(payload: BackupPayload) -> BackupState:
    if isinstance(payload, BackupEnvelope):
        state_or_snapshot = payload.data
        if payload.schema_version is not None:
            version_text = str(payload.schema_version)
            if not re.fullmatch(r"[1-3](?:\.0){0,2}", version_text):
                raise HTTPException(status_code=422, detail="Unsupported backup schema")
    else:
        state_or_snapshot = payload

    if isinstance(state_or_snapshot, StateSnapshot):
        return state_or_snapshot.state
    if isinstance(state_or_snapshot, BackupState):
        return state_or_snapshot
    raise HTTPException(status_code=422, detail="Invalid backup state")


def _money_cents(value: Decimal) -> int:
    try:
        return decimal_to_cents(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Backup contains an invalid amount") from exc


def _canonical_date(value: str, language: str) -> date:
    normalized = finmentor_core.normalize_date_input(
        value,
        "mdy" if language == "en" else "dmy",
    )
    if normalized is None:
        raise HTTPException(status_code=422, detail="Backup contains an invalid date")
    return date.fromisoformat(normalized)


def _stable_id(tenant_id: uuid.UUID, kind: str, source_id: str) -> uuid.UUID:
    return uuid.uuid5(tenant_id, f"{kind}:{source_id}")


def _json_safe(value: Any) -> Any:
    if isinstance(value, Decimal):
        return format(value, "f")
    if isinstance(value, dict):
        return {key: _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    return value


def _transaction_fingerprint(
    entry: Any,
    state: BackupState,
) -> tuple[date, int, str]:
    transaction_date = _canonical_date(entry.date, state.profile.language)
    amount_cents = _money_cents(entry.amount)
    fingerprint = finmentor_core.build_transaction_fingerprint(
        transaction_date.isoformat(),
        entry.type,
        cents_to_decimal_string(amount_cents),
        entry.description,
        "mdy" if state.profile.language == "en" else "dmy",
    )
    return transaction_date, amount_cents, fingerprint


async def _update_profile(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    state: BackupState,
) -> None:
    profile = await session.scalar(select(Profile).where(Profile.tenant_id == tenant_id))
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    source = state.profile
    country_code = (
        source.country_code
        or {
            "es-PA": "PA",
            "es-ES": "ES",
            "en-US": "US",
            "en-EU": "EU",
            "es-419": "MX",
        }[source.region]
    )
    profile.display_name = source.name
    profile.mode = source.mode
    profile.region = source.region
    profile.country_code = country_code
    profile.language = source.language
    profile.currency = source.currency
    profile.pay_cycle = source.pay_cycle
    profile.household_size = source.household_size
    profile.income_per_cycle_cents = _money_cents(source.income_per_cycle)
    profile.liquid_savings_cents = _money_cents(source.liquid_savings)
    profile.local_only = source.privacy_settings.local_only
    profile.ai_enabled = source.privacy_settings.ai_enabled
    profile.payroll_config_json = _json_safe(
        {
            "payroll": (
                source.payroll.model_dump(by_alias=True, mode="python")
                if source.payroll is not None
                else {}
            ),
            "gigInputs": source.gig_inputs.model_dump(by_alias=True, mode="python"),
            "subscriptions": [
                subscription.model_dump(by_alias=True, mode="python")
                for subscription in state.subscriptions
            ],
            "businessTaxReserveRate": source.business_tax_reserve_rate,
        }
    )


async def _import_accounts(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    state: BackupState,
) -> dict[str, uuid.UUID]:
    account_ids: dict[str, uuid.UUID] = {}
    existing = {
        account.id: account
        for account in await session.scalars(select(Account).where(Account.tenant_id == tenant_id))
    }
    for source in state.accounts:
        account_id = _stable_id(tenant_id, "account", source.id)
        account_ids[source.id] = account_id
        account = existing.get(account_id)
        values = {
            "name": source.name,
            "account_type": source.account_type,
            "currency": source.currency,
            "balance_cents": source.balance_cents,
        }
        if account is None:
            session.add(Account(id=account_id, tenant_id=tenant_id, **values))
        else:
            for field, value in values.items():
                setattr(account, field, value)
    await session.flush()
    return account_ids


async def _import_transactions(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    state: BackupState,
    account_ids: dict[str, uuid.UUID],
) -> tuple[int, int]:
    existing_rows = list(
        await session.scalars(select(Transaction).where(Transaction.tenant_id == tenant_id))
    )
    rows_by_id = {transaction.id: transaction for transaction in existing_rows}
    fingerprints: set[str] = set()
    for existing in existing_rows:
        if existing.dedupe_fingerprint:
            fingerprints.add(existing.dedupe_fingerprint)
        else:
            fingerprints.add(
                finmentor_core.build_transaction_fingerprint(
                    existing.tx_date.isoformat(),
                    existing.tx_type,
                    cents_to_decimal_string(existing.amount_cents),
                    existing.description,
                    "dmy",
                )
            )

    imported = 0
    duplicates = 0
    for source in state.transactions:
        tx_date, amount_cents, fingerprint = _transaction_fingerprint(source, state)
        row_id = _stable_id(tenant_id, "transaction", source.id)
        existing = rows_by_id.get(row_id)
        if existing is None and fingerprint in fingerprints:
            duplicates += 1
            continue
        account_id = account_ids.get(source.account_id) if source.account_id is not None else None
        if source.account_id is not None and account_id is None:
            raise HTTPException(
                status_code=422,
                detail="Backup transaction refers to an unknown account",
            )
        values = {
            "account_id": account_id,
            "tx_date": tx_date,
            "description": source.description,
            "amount_cents": amount_cents,
            "currency": state.profile.currency,
            "tx_type": source.type,
            "category": source.category,
            "wallet": source.wallet,
            "dedupe_fingerprint": fingerprint,
        }
        if existing is None:
            session.add(Transaction(id=row_id, tenant_id=tenant_id, **values))
            fingerprints.add(fingerprint)
        else:
            for field, value in values.items():
                setattr(existing, field, value)
            fingerprints.add(fingerprint)
        imported += 1
    await session.flush()
    return imported, duplicates


async def _import_debts(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    state: BackupState,
) -> int:
    existing = {
        debt.id: debt
        for debt in await session.scalars(select(Debt).where(Debt.tenant_id == tenant_id))
    }
    count = 0
    for source in state.debts:
        debt_id = _stable_id(tenant_id, "debt", source.id)
        values = {
            "label": source.label,
            "category": source.category,
            "balance_cents": _money_cents(source.balance),
            "apr_bps": int((source.apr * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP)),
            "min_payment_cents": _money_cents(source.min_payment),
        }
        debt = existing.get(debt_id)
        if debt is None:
            session.add(Debt(id=debt_id, tenant_id=tenant_id, **values))
        else:
            for field, value in values.items():
                setattr(debt, field, value)
        count += 1
    await session.flush()
    return count


async def _import_budgets(
    session: AsyncSession,
    tenant_id: uuid.UUID,
    state: BackupState,
) -> int:
    for source in state.budgets:
        statement = pg_insert(Budget).values(
            tenant_id=tenant_id,
            period=source.period,
            category=source.category,
            limit_cents=source.limit_cents,
        )
        statement = statement.on_conflict_do_update(
            constraint="uq_budgets_tenant_period_category",
            set_={"limit_cents": statement.excluded.limit_cents},
        )
        await session.execute(statement)
    return len(state.budgets)


@router.post("/backup")
async def import_backup(
    request: Request,
    user: CurrentUser,
    session: SessionDep,
) -> dict[str, int | str]:
    body = await request.body()
    if len(body) > BACKUP_MAX_BYTES:
        raise HTTPException(status_code=413, detail="Backup is too large")
    try:
        raw_payload = json.loads(body, parse_float=Decimal)
        parsed = backup_adapter.validate_python(raw_payload)
    except (json.JSONDecodeError, UnicodeDecodeError, ValidationError) as exc:
        raise HTTPException(status_code=422, detail="Invalid backup format") from exc
    state = _extract_state(parsed)

    await _update_profile(session, user.id, state)
    accounts = await _import_accounts(session, user.id, state)
    transactions, duplicates = await _import_transactions(
        session,
        user.id,
        state,
        accounts,
    )
    debts = await _import_debts(session, user.id, state)
    budgets = await _import_budgets(session, user.id, state)
    session.add(
        AuditLog(
            tenant_id=user.id,
            actor_user_id=user.id,
            event_type="backup.imported",
            resource_type="backup",
            resource_id=str(user.id),
            metadata_json={
                "accounts": len(accounts),
                "transactions": transactions,
                "duplicates": duplicates,
                "debts": debts,
                "budgets": budgets,
            },
        )
    )
    await session.commit()

    return {
        "status": "imported",
        "accounts": len(accounts),
        "transactions": transactions,
        "duplicates": duplicates,
        "debts": debts,
        "budgets": budgets,
    }
