from __future__ import annotations

from decimal import Decimal

import finmentor_core


def cents_to_decimal_string(cents: int) -> str:
    sign = "-" if cents < 0 else ""
    whole, fractional = divmod(abs(cents), 100)
    return f"{sign}{whole}.{fractional:02d}"


def decimal_to_cents(value: Decimal) -> int:
    rounded = Decimal(finmentor_core.round_money(format(value, "f")))
    cents = rounded * 100
    if cents != cents.to_integral_value():
        raise ValueError("Amount cannot be represented in cents")
    result = int(cents)
    if not -(2**63) <= result <= 2**63 - 1:
        raise ValueError("Amount exceeds the supported range")
    return result
