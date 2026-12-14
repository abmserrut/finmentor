from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import Field, StrictInt, field_validator, model_validator

from app.schemas.common import Cents, ReadModel, WriteModel, validate_currency, validate_period

ProfileMode = Literal["salaried", "household", "student", "senior", "freelancer", "launchpad"]
PayCycle = Literal["quincenal", "biweekly", "monthly_12", "monthly_14"]
TransactionCategory = Literal[
    "housing_utilities",
    "essentials_grocery",
    "commute_essential",
    "commute_ondemand",
    "health_wellness",
    "fun_fund",
    "subscriptions",
    "micro_leak",
    "debt_payment",
    "business_expense",
    "savings",
]
DebtCategory = Literal["credit_card", "auto_loan", "mortgage", "personal_loan"]


class ProfileUpdate(WriteModel):
    display_name: str | None = Field(default=None, max_length=120)
    mode: ProfileMode | None = None
    region: str | None = Field(default=None, max_length=32)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    language: Literal["es", "en"] | None = None
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    pay_cycle: PayCycle | None = None
    household_size: Annotated[StrictInt, Field(ge=1, le=50)] | None = None
    income_per_cycle_cents: Cents | None = None
    liquid_savings_cents: Cents | None = None
    local_only: bool | None = None
    ai_enabled: bool | None = None
    payroll_config_json: dict[str, Any] | None = None

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str | None) -> str | None:
        return validate_currency(value) if value is not None else None

    @model_validator(mode="after")
    def require_updates(self) -> ProfileUpdate:
        if not self.model_fields_set:
            raise ValueError("At least one profile field must be provided")
        return self


class ProfileResponse(ReadModel):
    id: UUID
    user_id: UUID
    tenant_id: UUID
    display_name: str
    mode: str
    region: str
    country_code: str
    language: str
    currency: str
    pay_cycle: str
    household_size: int
    income_per_cycle_cents: int
    liquid_savings_cents: int
    local_only: bool
    ai_enabled: bool
    payroll_config_json: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class AccountCreate(WriteModel):
    name: str = Field(min_length=1, max_length=120)
    account_type: str = Field(min_length=1, max_length=32)
    currency: str = Field(min_length=3, max_length=3)
    balance_cents: Cents = 0

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        return validate_currency(value)


class AccountPatch(WriteModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    account_type: str | None = Field(default=None, min_length=1, max_length=32)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    balance_cents: Cents | None = None

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str | None) -> str | None:
        return validate_currency(value) if value is not None else None

    @model_validator(mode="after")
    def require_updates(self) -> AccountPatch:
        if not self.model_fields_set:
            raise ValueError("At least one account field must be provided")
        return self


class AccountResponse(ReadModel):
    id: UUID
    tenant_id: UUID
    name: str
    account_type: str
    currency: str
    balance_cents: int
    created_at: datetime
    updated_at: datetime


class TransactionCreate(WriteModel):
    account_id: UUID | None = None
    tx_date: str = Field(alias="date", min_length=8, max_length=40)
    description: str = Field(max_length=1000)
    amount_cents: Cents
    currency: str = Field(min_length=3, max_length=3)
    tx_type: Literal["income", "expense"] = Field(alias="type")
    category: TransactionCategory
    wallet: Literal["personal", "business"] = "personal"

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        return validate_currency(value)


class TransactionResponse(ReadModel):
    id: UUID
    tenant_id: UUID
    account_id: UUID | None
    tx_date: date
    description: str
    amount_cents: int
    currency: str
    tx_type: str
    category: str
    wallet: str
    dedupe_fingerprint: str | None
    created_at: datetime
    updated_at: datetime


class DebtCreate(WriteModel):
    label: str = Field(min_length=1, max_length=120)
    category: DebtCategory
    balance_cents: Cents
    apr_bps: Annotated[StrictInt, Field(ge=0, le=1_000_000)]
    min_payment_cents: Cents


class DebtPatch(WriteModel):
    label: str | None = Field(default=None, min_length=1, max_length=120)
    category: DebtCategory | None = None
    balance_cents: Cents | None = None
    apr_bps: Annotated[StrictInt, Field(ge=0, le=1_000_000)] | None = None
    min_payment_cents: Cents | None = None

    @model_validator(mode="after")
    def require_updates(self) -> DebtPatch:
        if not self.model_fields_set:
            raise ValueError("At least one debt field must be provided")
        return self


class DebtResponse(ReadModel):
    id: UUID
    tenant_id: UUID
    label: str
    category: str
    balance_cents: int
    apr_bps: int
    min_payment_cents: int
    created_at: datetime
    updated_at: datetime


class BudgetWrite(WriteModel):
    period: str = Field(min_length=7, max_length=7)
    category: str = Field(min_length=1, max_length=64)
    limit_cents: Cents

    @field_validator("period")
    @classmethod
    def validate_budget_period(cls, value: str) -> str:
        return validate_period(value)


class BudgetResponse(ReadModel):
    id: UUID
    tenant_id: UUID
    period: str
    category: str
    limit_cents: int
    created_at: datetime
    updated_at: datetime


class TransactionPeriodQuery(WriteModel):
    period: str | None = Field(default=None, min_length=7, max_length=7)

    @field_validator("period")
    @classmethod
    def validate_optional_period(cls, value: str | None) -> str | None:
        return validate_period(value) if value is not None else None
