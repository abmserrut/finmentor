from __future__ import annotations

import uuid
from datetime import date

import pytest
from conftest import run_alembic
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.models import (
    Account,
    AuditLog,
    Budget,
    Debt,
    Profile,
    Transaction,
    User,
)


def test_migration_downgrade_then_upgrade(migrated_database: str) -> None:
    run_alembic(migrated_database, "downgrade", "base")
    run_alembic(migrated_database, "upgrade", "head")
    run_alembic(migrated_database, "check")


@pytest.mark.asyncio
async def test_user_delete_cascades_and_money_remains_integer(
    migrated_database: str,
) -> None:
    engine = create_async_engine(migrated_database, pool_pre_ping=True)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    user_id = uuid.uuid4()

    async with session_factory() as session:
        user = User(
            id=user_id,
            email=f"{user_id.hex}@example.test",
            password_hash="argon2id-test-hash",
        )
        session.add(user)
        await session.flush()

        profile = Profile(
            user_id=user_id,
            tenant_id=user_id,
            mode="salaried",
            region="en-US",
            country_code="US",
            language="en",
            currency="USD",
            pay_cycle="monthly_12",
            household_size=1,
            income_per_cycle_cents=9_007_199_254_740_993,
            liquid_savings_cents=1_234_567,
        )
        account = Account(
            tenant_id=user_id,
            name="Primary",
            account_type="checking",
            currency="USD",
            balance_cents=8_765_432,
        )
        session.add_all([profile, account])
        await session.flush()

        session.add_all(
            [
                Transaction(
                    tenant_id=user_id,
                    account_id=account.id,
                    tx_date=date(2026, 12, 13),
                    description="Exact integer amount",
                    amount_cents=9_007_199_254_740_993,
                    currency="USD",
                    tx_type="expense",
                    category="test",
                    wallet="checking",
                    dedupe_fingerprint="fixture-fingerprint",
                ),
                Debt(
                    tenant_id=user_id,
                    label="Test debt",
                    category="credit",
                    balance_cents=1_234_567,
                    apr_bps=1_250,
                    min_payment_cents=45_600,
                ),
                Budget(
                    tenant_id=user_id,
                    period="2026-12",
                    category="test",
                    limit_cents=7_654_321,
                ),
                AuditLog(
                    tenant_id=user_id,
                    actor_user_id=user_id,
                    event_type="test.created",
                    resource_type="test",
                    resource_id="fixture",
                    metadata_json={"source": "pytest"},
                ),
            ]
        )
        await session.commit()

        stored_income = await session.scalar(
            select(Profile.income_per_cycle_cents).where(Profile.user_id == user_id)
        )
        stored_amount = await session.scalar(
            select(Transaction.amount_cents).where(Transaction.tenant_id == user_id)
        )
        assert stored_income == 9_007_199_254_740_993
        assert stored_amount == 9_007_199_254_740_993
        assert isinstance(stored_income, int)
        assert isinstance(stored_amount, int)

        await session.delete(account)
        await session.commit()
        detached_account_id = await session.scalar(
            select(Transaction.account_id).where(Transaction.tenant_id == user_id)
        )
        assert detached_account_id is None
        retained_tenant_id = await session.scalar(
            select(Transaction.tenant_id).where(Transaction.tenant_id == user_id)
        )
        assert retained_tenant_id == user_id

        await session.delete(user)
        await session.commit()

        for model in (Profile, Account, Transaction, Debt, Budget, AuditLog):
            row_count = await session.scalar(
                select(func.count()).select_from(model).where(model.tenant_id == user_id)
            )
            assert row_count == 0, f"{model.__tablename__} contains orphaned rows"

    await engine.dispose()


@pytest.mark.asyncio
async def test_composite_account_foreign_key_rejects_cross_tenant_reference(
    migrated_database: str,
) -> None:
    engine = create_async_engine(migrated_database, pool_pre_ping=True)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    tenant_a_id = uuid.uuid4()
    tenant_b_id = uuid.uuid4()
    account_id = uuid.uuid4()

    async with session_factory() as session:
        session.add_all(
            [
                User(
                    id=tenant_a_id,
                    email=f"{tenant_a_id.hex}@example.test",
                    password_hash="argon2id-test-hash",
                ),
                User(
                    id=tenant_b_id,
                    email=f"{tenant_b_id.hex}@example.test",
                    password_hash="argon2id-test-hash",
                ),
            ]
        )
        await session.flush()
        session.add(
            Account(
                id=account_id,
                tenant_id=tenant_b_id,
                name="Tenant B account",
                account_type="checking",
                currency="USD",
                balance_cents=0,
            )
        )
        await session.commit()

    async with session_factory() as session:
        session.add(
            Transaction(
                tenant_id=tenant_a_id,
                account_id=account_id,
                tx_date=date(2026, 12, 13),
                description="Cross-tenant reference",
                amount_cents=100,
                currency="USD",
                tx_type="expense",
                category="test",
                wallet="personal",
            )
        )
        with pytest.raises(IntegrityError):
            await session.flush()

    await engine.dispose()
