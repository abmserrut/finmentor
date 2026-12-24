from __future__ import annotations

import json
from collections.abc import Callable
from decimal import Decimal
from typing import Any, Literal

import finmentor_core
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator


def _to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class StrictToolInput(BaseModel):
    model_config = ConfigDict(
        alias_generator=_to_camel,
        populate_by_name=True,
        extra="forbid",
        str_strip_whitespace=False,
    )


PayrollCycle = Literal["quincenal", "biweekly", "monthly_12", "monthly_14"]
PayrollCountry = Literal["PA", "MX", "CO", "BR", "AR", "UY", "ES", "US", "EU", "CUSTOM"]
ProfileMode = Literal["salaried", "household", "student", "senior", "freelancer", "launchpad"]
TransactionType = Literal["income", "expense"]


class ExtraDeductionInput(StrictToolInput):
    id: str = Field(min_length=1, max_length=80)
    label: str = Field(max_length=120)
    type: Literal["fixed", "percent"]
    value: Decimal = Field(ge=0)


class PayrollToolInput(StrictToolInput):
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
    extra_deductions: list[ExtraDeductionInput] = Field(default_factory=list)

    @model_validator(mode="after")
    def require_gross_input(self) -> PayrollToolInput:
        if self.country_code == "PA" and self.use_progressive_panama_isr:
            if self.gross_monthly is None:
                raise ValueError("grossMonthly is required for progressive Panama payroll")
        elif self.amount_per_cycle is None:
            raise ValueError("amountPerCycle is required for flat-rate payroll")
        return self


class BudgetProfileInput(StrictToolInput):
    mode: ProfileMode = "salaried"
    region: str = "es-419"
    country_code: str = "PA"
    currency: str = "USD"
    pay_cycle: PayrollCycle = "monthly_12"
    income_per_cycle: Decimal = Field(ge=0)
    liquid_savings: Decimal = Field(default=Decimal("0"), ge=0)
    household_size: int = Field(default=1, ge=1, le=50)
    business_tax_reserve_rate: Decimal = Field(default=Decimal("0"), ge=0, le=100)


class BudgetTransactionInput(StrictToolInput):
    id: str = Field(default="", max_length=128)
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    amount: Decimal = Field(ge=0)
    type: TransactionType
    category: str = Field(min_length=1, max_length=64)


class BudgetSubscriptionInput(StrictToolInput):
    id: str = Field(default="", max_length=128)
    monthly_cost: Decimal = Field(ge=0)
    active_in_rotation: bool = False


class BudgetRowInput(StrictToolInput):
    period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    category: str = Field(min_length=1, max_length=64)
    limit_cents: int = Field(ge=0, le=9_223_372_036_854_775_807)


class BudgetSummaryToolInput(StrictToolInput):
    period: str
    profile: BudgetProfileInput
    subscriptions: list[BudgetSubscriptionInput] = Field(default_factory=list)
    budgets: list[BudgetRowInput] = Field(default_factory=list)
    transactions: list[BudgetTransactionInput] = Field(default_factory=list)

    @field_validator("period")
    @classmethod
    def validate_period(cls, value: str) -> str:
        if value == "all":
            return value
        if len(value) != 7 or value[4] != "-":
            raise ValueError("period must use YYYY-MM format or all")
        year, month = value.split("-")
        if not year.isdigit() or not month.isdigit() or not 1 <= int(month) <= 12:
            raise ValueError("period must use YYYY-MM format or all")
        return value


class DebtInput(StrictToolInput):
    id: str = Field(default="", max_length=128)
    balance: Decimal = Field(ge=0)
    apr: Decimal = Field(ge=0, le=10_000)
    min_payment: Decimal = Field(ge=0)


class DebtPayoffToolInput(StrictToolInput):
    debts: list[DebtInput] = Field(default_factory=list)
    extra_monthly_payment: Decimal = Field(default=Decimal("0"), ge=0)


class ToolExecutionResult(BaseModel):
    """Structured result for an allowlisted tutor tool call."""

    model_config = ConfigDict(frozen=True)

    name: str
    status: Literal["ok", "error"]
    output: dict[str, Any] | None = None
    error_code: str | None = None
    error_message: str | None = None


class _ToolSpec:
    __slots__ = ("description", "input_model", "runner")

    def __init__(
        self,
        description: str,
        input_model: type[StrictToolInput],
        runner: Callable[[str], str],
    ) -> None:
        self.description = description
        self.input_model = input_model
        self.runner = runner


def _run_payroll(payload_json: str) -> str:
    return finmentor_core.compute_payroll(payload_json)


def _run_budget_summary(payload_json: str) -> str:
    return finmentor_core.compute_budget_summary(payload_json)


def _run_debt_payoff(payload_json: str) -> str:
    return finmentor_core.simulate_debt_payoff(payload_json)


_TOOL_REGISTRY: dict[str, _ToolSpec] = {
    "compute_payroll": _ToolSpec(
        description=(
            "Calculate payroll deductions, taxes, net pay, and thirteenth-month "
            "figures with the exact FinMentor core engine. Never calculate money in prose."
        ),
        input_model=PayrollToolInput,
        runner=_run_payroll,
    ),
    "compute_budget_summary": _ToolSpec(
        description=(
            "Summarize monthly income, category spending, subscriptions, and net "
            "cashflow with the exact FinMentor core engine."
        ),
        input_model=BudgetSummaryToolInput,
        runner=_run_budget_summary,
    ),
    "simulate_debt_payoff": _ToolSpec(
        description=(
            "Compare avalanche and snowball debt payoff timelines, interest, and "
            "savings with the exact FinMentor core engine."
        ),
        input_model=DebtPayoffToolInput,
        runner=_run_debt_payoff,
    ),
}


def _error_result(name: str, error_code: str, error_message: str) -> ToolExecutionResult:
    return ToolExecutionResult(
        name=name,
        status="error",
        error_code=error_code,
        error_message=error_message,
    )


def get_tool_definitions() -> list[dict[str, Any]]:
    """Return allowlisted tool specs in OpenAI, Ollama, and Groq function format.

    Gemini function declarations accept the same name, description, and JSON
    Schema parameters objects found inside each function entry.
    """

    definitions: list[dict[str, Any]] = []
    for name, spec in _TOOL_REGISTRY.items():
        definitions.append(
            {
                "type": "function",
                "function": {
                    "name": name,
                    "description": spec.description,
                    "parameters": spec.input_model.model_json_schema(by_alias=True),
                },
            }
        )
    return definitions


def execute_tool(name: str, arguments: dict[str, Any]) -> ToolExecutionResult:
    """Validate arguments and dispatch an allowlisted tool to finmentor_core."""

    spec = _TOOL_REGISTRY.get(name)
    if spec is None:
        return _error_result(name, "unknown_tool", "Tool is not allowlisted")
    if not isinstance(arguments, dict):
        return _error_result(name, "invalid_arguments", "Tool arguments must be an object")

    try:
        validated = spec.input_model.model_validate(arguments)
    except ValidationError:
        return _error_result(name, "invalid_arguments", "Tool arguments failed validation")
    except ValueError:
        return _error_result(name, "invalid_arguments", "Tool arguments failed validation")

    payload = validated.model_dump(mode="json", by_alias=True, exclude_none=True)
    payload_json = json.dumps(payload, separators=(",", ":"))
    try:
        raw_result = spec.runner(payload_json)
    except ValueError as exc:
        message = str(exc).strip()[:200] or "Core rejected the tool input"
        return _error_result(name, "core_validation_error", message)
    except Exception:
        return _error_result(name, "core_execution_error", "Core tool execution failed")

    try:
        output = json.loads(raw_result)
    except ValueError:
        return _error_result(name, "invalid_core_output", "Core returned invalid JSON")
    if not isinstance(output, dict):
        return _error_result(name, "invalid_core_output", "Core result must be a JSON object")

    return ToolExecutionResult(name=name, status="ok", output=output)
