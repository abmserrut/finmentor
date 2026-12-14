from __future__ import annotations

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field, StrictInt, field_validator

from app.schemas.common import Cents, WriteModel
from app.schemas.resources import DebtCategory, PayCycle, ProfileMode, TransactionCategory

Region = Literal["es-PA", "es-419", "en-US", "es-ES", "en-EU"]
Currency = Literal["USD", "EUR", "MXN", "COP", "BRL", "ARS", "UYU", "CLP", "PEN", "GBP"]


class BackupPayrollDeduction(WriteModel):
    id: str
    label: str
    type: Literal["fixed", "percent"]
    value: Decimal = Field(ge=0)


class BackupPayroll(WriteModel):
    country_code: str | None = Field(default=None, alias="countryCode")
    annual_payments_count: Literal[12, 13, 14] | None = Field(
        default=None,
        alias="annualPaymentsCount",
    )
    input_mode: Literal["gross", "net"]
    gross_per_cycle: Decimal = Field(alias="grossPerCycle", ge=0)
    net_per_cycle: Decimal = Field(alias="netPerCycle", ge=0)
    include_thirteenth_month: bool = Field(alias="includeThirteenthMonth")
    social_security_pct: Decimal = Field(alias="socialSecurityPct", ge=0)
    thirteenth_social_security_pct: Decimal = Field(
        alias="thirteenthSocialSecurityPct",
        ge=0,
    )
    educational_insurance_pct: Decimal = Field(alias="educationalInsurancePct", ge=0)
    use_progressive_panama_isr: bool = Field(alias="useProgressivePanamaIsr")
    flat_income_tax_pct: Decimal = Field(alias="flatIncomeTaxPct", ge=0)
    extra_deductions: list[BackupPayrollDeduction] = Field(
        alias="extraDeductions",
        default_factory=list,
    )


class BackupGigInputs(WriteModel):
    gross_monthly: Decimal = Field(alias="grossMonthly", ge=0)
    fuel_monthly: Decimal = Field(alias="fuelMonthly", ge=0)
    maintenance_monthly: Decimal = Field(alias="maintenanceMonthly", ge=0)
    platform_fee_pct: Decimal = Field(alias="platformFeePct", ge=0, le=100)


class BackupPrivacySettings(WriteModel):
    local_only: bool = Field(alias="localOnly")
    ai_enabled: bool = Field(alias="aiEnabled")


class BackupProfile(WriteModel):
    id: str
    name: str = Field(min_length=1, max_length=120)
    localized_name: dict[str, str] | None = Field(default=None, alias="localizedName")
    role_label: str = Field(alias="roleLabel", max_length=120)
    localized_role: dict[str, str] | None = Field(default=None, alias="localizedRole")
    language: Literal["es", "en"]
    mode: ProfileMode
    region: Region
    country_code: str | None = Field(default=None, alias="countryCode")
    currency: Currency
    pay_cycle: PayCycle = Field(alias="payCycle")
    household_size: Annotated[StrictInt, Field(ge=1, le=50)] = Field(alias="householdSize")
    age: Decimal = Field(gt=0, le=150)
    income_per_cycle: Decimal = Field(alias="incomePerCycle", ge=0)
    payroll: BackupPayroll | None = None
    liquid_savings: Decimal = Field(alias="liquidSavings", ge=0)
    business_tax_reserve_rate: Decimal = Field(alias="businessTaxReserveRate", ge=0, le=100)
    gig_inputs: BackupGigInputs = Field(alias="gigInputs")
    privacy_settings: BackupPrivacySettings = Field(alias="privacySettings")
    tour_completed: bool = Field(alias="tourCompleted")


class BackupTransaction(WriteModel):
    id: str = Field(min_length=1, max_length=256)
    date: str = Field(min_length=8, max_length=40)
    description: str = Field(max_length=1000)
    localized_description: dict[str, str] | None = Field(
        default=None,
        alias="localizedDescription",
    )
    amount: Decimal = Field(ge=0)
    type: Literal["income", "expense"]
    category: TransactionCategory
    wallet: Literal["personal", "business"]
    is_recurring: bool | None = Field(default=None, alias="isRecurring")
    sync_pending: bool | None = Field(default=None, alias="syncPending")
    account_id: str | None = Field(default=None, alias="accountId")


class BackupDebt(WriteModel):
    id: str = Field(min_length=1, max_length=256)
    label: str = Field(max_length=120)
    localized_label: dict[str, str] | None = Field(default=None, alias="localizedLabel")
    category: DebtCategory
    balance: Decimal = Field(ge=0)
    apr: Decimal = Field(ge=0, le=10000)
    min_payment: Decimal = Field(alias="minPayment", ge=0)


class BackupSubscription(WriteModel):
    id: str = Field(min_length=1, max_length=256)
    name: str = Field(max_length=120)
    localized_name: dict[str, str] | None = Field(default=None, alias="localizedName")
    monthly_cost: Decimal = Field(alias="monthlyCost", ge=0)
    category: Literal["streaming", "music", "gaming", "ai_app"]
    active_in_rotation: bool = Field(alias="activeInRotation")


class BackupAccount(WriteModel):
    id: str = Field(min_length=1, max_length=256)
    name: str = Field(min_length=1, max_length=120)
    account_type: str = Field(alias="accountType", min_length=1, max_length=32)
    currency: Currency
    balance_cents: Cents = Field(alias="balanceCents")


class BackupBudget(WriteModel):
    period: str = Field(min_length=7, max_length=7)
    category: str = Field(min_length=1, max_length=64)
    limit_cents: Cents = Field(alias="limitCents")

    @field_validator("period")
    @classmethod
    def validate_period(cls, value: str) -> str:
        import re

        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
            raise ValueError("Period must use YYYY-MM format")
        return value


class BackupState(WriteModel):
    schema_version: Literal[1, 2, 3] | None = Field(default=None, alias="schemaVersion")
    has_entered_workspace: bool = Field(alias="hasEnteredWorkspace")
    active_persona_id: str = Field(alias="activePersonaId")
    profile: BackupProfile
    transactions: list[BackupTransaction] = Field(default_factory=list)
    debts: list[BackupDebt] = Field(default_factory=list)
    subscriptions: list[BackupSubscription] = Field(default_factory=list)
    challenge_progress: dict[str, Decimal] = Field(
        default_factory=dict,
        alias="challengeProgress",
    )
    completed_micro_missions: list[str] = Field(
        default_factory=list,
        alias="completedMicroMissions",
    )
    last_updated_iso: str = Field(alias="lastUpdatedIso")
    accounts: list[BackupAccount] = Field(default_factory=list)
    budgets: list[BackupBudget] = Field(default_factory=list)


class StateSnapshot(WriteModel):
    id: str = Field(min_length=1)
    created_at_iso: str = Field(alias="createdAtIso")
    reason: Literal["persona_switch", "start_blank", "before_restore", "manual"]
    persona_name: str = Field(alias="personaName")
    currency: Currency
    transaction_count: Annotated[StrictInt, Field(ge=0)] = Field(alias="transactionCount")
    state: BackupState


class BackupEnvelope(WriteModel):
    exported_at: str | None = Field(default=None, alias="exportedAt")
    schema_version: str | StrictInt | None = Field(default=None, alias="schemaVersion")
    note: str | None = None
    data: BackupState | StateSnapshot


BackupPayload = Annotated[
    BackupEnvelope | StateSnapshot | BackupState,
    Field(union_mode="smart"),
]
