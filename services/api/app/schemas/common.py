from __future__ import annotations

import re
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StrictInt

Cents = Annotated[StrictInt, Field(ge=0, le=9_223_372_036_854_775_807)]


def to_camel(value: str) -> str:
    first, *rest = value.split("_")
    return first + "".join(part.capitalize() for part in rest)


class WriteModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        extra="forbid",
        populate_by_name=True,
        str_strip_whitespace=False,
    )


class ReadModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        from_attributes=True,
        populate_by_name=True,
    )


def validate_email(value: str) -> str:
    normalized = value.strip().lower()
    if len(normalized) > 320 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", normalized):
        raise ValueError("A valid email address is required")
    return normalized


def validate_currency(value: str) -> str:
    normalized = value.strip().upper()
    if not re.fullmatch(r"[A-Z]{3}", normalized):
        raise ValueError("Currency must be a three-letter code")
    return normalized


def validate_period(value: str) -> str:
    if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
        raise ValueError("Period must use YYYY-MM format")
    return value


class LocalizedText(WriteModel):
    es: str
    en: str


class ProfileSummary(ReadModel):
    id: str
    email: str
    is_active: bool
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
