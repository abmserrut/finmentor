from __future__ import annotations

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field, StrictInt, model_validator

from app.schemas.common import WriteModel

PayrollCycle = Literal["quincenal", "biweekly", "monthly_12", "monthly_14"]
PayrollCountry = Literal["PA", "MX", "CO", "BR", "AR", "UY", "ES", "US", "EU", "CUSTOM"]


class ExtraDeduction(WriteModel):
    id: str = Field(min_length=1, max_length=80)
    label: str = Field(max_length=120)
    type: Literal["fixed", "percent"]
    value: Decimal = Field(ge=0)


class PayrollRequest(WriteModel):
    country_code: PayrollCountry = "US"
    pay_cycle: PayrollCycle = "monthly_12"
    annual_payments_count: Literal[12, 13, 14] = 12
    amount_per_cycle: Decimal | None = Field(default=None, ge=0)
    gross_monthly: Decimal | None = Field(default=None, ge=0)
    input_mode: Literal["gross", "net"] = "gross"
    social_security_pct: Decimal = Field(default=Decimal("0"), ge=0, le=100)
    thirteenth_social_security_pct: Decimal = Field(default=Decimal("0"), ge=0, le=100)
    educational_insurance_pct: Decimal = Field(default=Decimal("0"), ge=0, le=100)
    flat_income_tax_pct: Decimal = Field(default=Decimal("0"), ge=0, le=100)
    use_progressive_panama_isr: bool = False
    extra_deductions: list[ExtraDeduction] = Field(default_factory=list)

    @model_validator(mode="after")
    def require_gross_input(self) -> PayrollRequest:
        if self.country_code == "PA" and self.use_progressive_panama_isr:
            if self.gross_monthly is None:
                raise ValueError("grossMonthly is required for progressive Panama payroll")
        elif self.amount_per_cycle is None:
            raise ValueError("amountPerCycle is required for flat-rate payroll")
        return self


class DebtPayoffRequest(WriteModel):
    extra_monthly_payment_cents: Annotated[StrictInt, Field(ge=0, le=9_223_372_036_854_775_807)] = 0
