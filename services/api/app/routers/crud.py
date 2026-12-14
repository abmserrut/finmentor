from __future__ import annotations

from datetime import date
from typing import Annotated
from uuid import UUID

import finmentor_core
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.dependencies import CurrentUser
from app.models import Account, Budget, Debt, Profile, Transaction
from app.money import cents_to_decimal_string
from app.schemas.resources import (
    AccountCreate,
    AccountPatch,
    AccountResponse,
    BudgetResponse,
    BudgetWrite,
    DebtCreate,
    DebtPatch,
    DebtResponse,
    ProfileResponse,
    ProfileUpdate,
    TransactionCreate,
    TransactionResponse,
)

router = APIRouter(prefix="/api/v1", tags=["finance"])
SessionDep = Annotated[AsyncSession, Depends(get_session)]


def not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")


def normalize_transaction_date(raw: str, language: str) -> date:
    order_hint = "mdy" if language == "en" else "dmy"
    normalized = finmentor_core.normalize_date_input(raw, order_hint)
    if normalized is None:
        raise HTTPException(status_code=422, detail="Invalid transaction date")
    return date.fromisoformat(normalized)


@router.get("/profile", response_model=ProfileResponse)
async def get_profile(user: CurrentUser, session: SessionDep) -> Profile:
    profile = await session.scalar(select(Profile).where(Profile.tenant_id == user.id))
    if profile is None:
        raise not_found()
    return profile


@router.put("/profile", response_model=ProfileResponse)
async def update_profile(
    payload: ProfileUpdate,
    user: CurrentUser,
    session: SessionDep,
) -> Profile:
    profile = await session.scalar(select(Profile).where(Profile.tenant_id == user.id))
    if profile is None:
        raise not_found()
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    if not changes:
        raise HTTPException(status_code=422, detail="At least one profile field is required")
    for field, value in changes.items():
        setattr(profile, field, value)
    await session.commit()
    await session.refresh(profile)
    return profile


@router.get("/accounts", response_model=list[AccountResponse])
async def list_accounts(
    user: CurrentUser,
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Account]:
    result = await session.scalars(
        select(Account)
        .where(Account.tenant_id == user.id)
        .order_by(Account.created_at, Account.id)
        .offset(offset)
        .limit(limit)
    )
    return list(result)


@router.post(
    "/accounts",
    response_model=AccountResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_account(
    payload: AccountCreate,
    user: CurrentUser,
    session: SessionDep,
) -> Account:
    account = Account(tenant_id=user.id, **payload.model_dump())
    session.add(account)
    await session.commit()
    await session.refresh(account)
    return account


@router.patch("/accounts/{account_id}", response_model=AccountResponse)
async def update_account(
    account_id: UUID,
    payload: AccountPatch,
    user: CurrentUser,
    session: SessionDep,
) -> Account:
    account = await session.scalar(
        select(Account).where(Account.id == account_id, Account.tenant_id == user.id)
    )
    if account is None:
        raise not_found()
    for field, value in payload.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(account, field, value)
    await session.commit()
    await session.refresh(account)
    return account


@router.delete("/accounts/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    account_id: UUID,
    user: CurrentUser,
    session: SessionDep,
) -> Response:
    account = await session.scalar(
        select(Account).where(Account.id == account_id, Account.tenant_id == user.id)
    )
    if account is None:
        raise not_found()
    await session.delete(account)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/transactions", response_model=list[TransactionResponse])
async def list_transactions(
    user: CurrentUser,
    session: SessionDep,
    period: Annotated[
        str | None,
        Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    ] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[Transaction]:
    query = select(Transaction).where(Transaction.tenant_id == user.id)
    if period is not None:
        year, month = (int(part) for part in period.split("-"))
        start = date(year, month, 1)
        end = date(year + (month == 12), 1 if month == 12 else month + 1, 1)
        query = query.where(Transaction.tx_date >= start, Transaction.tx_date < end)
    result = await session.scalars(
        query.order_by(Transaction.tx_date.desc(), Transaction.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return list(result)


@router.post(
    "/transactions",
    response_model=TransactionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_transaction(
    payload: TransactionCreate,
    user: CurrentUser,
    session: SessionDep,
) -> Transaction:
    profile = await session.scalar(select(Profile).where(Profile.tenant_id == user.id))
    if profile is None:
        raise not_found()
    if payload.account_id is not None:
        account = await session.scalar(
            select(Account).where(
                Account.id == payload.account_id,
                Account.tenant_id == user.id,
            )
        )
        if account is None:
            raise not_found()

    tx_date = normalize_transaction_date(payload.tx_date, profile.language)
    amount = cents_to_decimal_string(payload.amount_cents)
    fingerprint = finmentor_core.build_transaction_fingerprint(
        tx_date.isoformat(),
        payload.tx_type,
        amount,
        payload.description,
        "mdy" if profile.language == "en" else "dmy",
    )
    transaction = Transaction(
        tenant_id=user.id,
        account_id=payload.account_id,
        tx_date=tx_date,
        description=payload.description,
        amount_cents=payload.amount_cents,
        currency=payload.currency,
        tx_type=payload.tx_type,
        category=payload.category,
        wallet=payload.wallet,
        dedupe_fingerprint=fingerprint,
    )
    session.add(transaction)
    await session.commit()
    await session.refresh(transaction)
    return transaction


@router.delete(
    "/transactions/{account_tx_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_transaction(
    account_tx_id: UUID,
    user: CurrentUser,
    session: SessionDep,
) -> Response:
    transaction = await session.scalar(
        select(Transaction).where(
            Transaction.id == account_tx_id,
            Transaction.tenant_id == user.id,
        )
    )
    if transaction is None:
        raise not_found()
    await session.delete(transaction)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/debts", response_model=list[DebtResponse])
async def list_debts(user: CurrentUser, session: SessionDep) -> list[Debt]:
    result = await session.scalars(
        select(Debt).where(Debt.tenant_id == user.id).order_by(Debt.created_at, Debt.id)
    )
    return list(result)


@router.post("/debts", response_model=DebtResponse, status_code=status.HTTP_201_CREATED)
async def create_debt(
    payload: DebtCreate,
    user: CurrentUser,
    session: SessionDep,
) -> Debt:
    debt = Debt(tenant_id=user.id, **payload.model_dump())
    session.add(debt)
    await session.commit()
    await session.refresh(debt)
    return debt


@router.patch("/debts/{debt_id}", response_model=DebtResponse)
async def update_debt(
    debt_id: UUID,
    payload: DebtPatch,
    user: CurrentUser,
    session: SessionDep,
) -> Debt:
    debt = await session.scalar(select(Debt).where(Debt.id == debt_id, Debt.tenant_id == user.id))
    if debt is None:
        raise not_found()
    for field, value in payload.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(debt, field, value)
    await session.commit()
    await session.refresh(debt)
    return debt


@router.delete("/debts/{debt_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_debt(
    debt_id: UUID,
    user: CurrentUser,
    session: SessionDep,
) -> Response:
    debt = await session.scalar(select(Debt).where(Debt.id == debt_id, Debt.tenant_id == user.id))
    if debt is None:
        raise not_found()
    await session.delete(debt)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/budgets", response_model=list[BudgetResponse])
async def list_budgets(
    user: CurrentUser,
    session: SessionDep,
    period: Annotated[
        str | None,
        Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    ] = None,
) -> list[Budget]:
    query = select(Budget).where(Budget.tenant_id == user.id)
    if period is not None:
        query = query.where(Budget.period == period)
    result = await session.scalars(query.order_by(Budget.period.desc(), Budget.category, Budget.id))
    return list(result)


@router.put("/budgets", response_model=BudgetResponse)
async def upsert_budget(
    payload: BudgetWrite,
    user: CurrentUser,
    session: SessionDep,
) -> Budget:
    values = payload.model_dump()
    statement = pg_insert(Budget).values(tenant_id=user.id, **values)
    statement = statement.on_conflict_do_update(
        constraint="uq_budgets_tenant_period_category",
        set_={"limit_cents": statement.excluded.limit_cents},
    )
    await session.execute(statement)
    await session.commit()
    budget = await session.scalar(
        select(Budget).where(
            Budget.tenant_id == user.id,
            Budget.period == payload.period,
            Budget.category == payload.category,
        )
    )
    if budget is None:
        raise not_found()
    return budget


@router.delete("/budgets/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_budget(
    budget_id: UUID,
    user: CurrentUser,
    session: SessionDep,
) -> Response:
    budget = await session.scalar(
        select(Budget).where(Budget.id == budget_id, Budget.tenant_id == user.id)
    )
    if budget is None:
        raise not_found()
    await session.delete(budget)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
