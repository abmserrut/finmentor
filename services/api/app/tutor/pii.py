from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

PiiCategory = Literal["ACCOUNT", "CARD", "EMAIL", "PHONE", "ID"]

_CATEGORY_ORDER: tuple[PiiCategory, ...] = (
    "ACCOUNT",
    "CARD",
    "EMAIL",
    "ID",
    "PHONE",
)

_PATTERNS: tuple[tuple[PiiCategory, str, re.Pattern[str]], ...] = (
    (
        "ID",
        "[ID]",
        re.compile(r"\b(?:PE|E|N)\s*-\s*\d{1,2}\s*-\s*\d{2,5}\b", re.IGNORECASE),
    ),
    (
        "ID",
        "[ID]",
        re.compile(r"\b\d{1,2}\s*-\s*\d{2,4}\s*-\s*\d{2,6}\b"),
    ),
    (
        "ACCOUNT",
        "[ACCOUNT]",
        re.compile(
            r"(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?:[ -]?\d{2,4}){2,7}(?![A-Za-z0-9])",
            re.IGNORECASE,
        ),
    ),
    (
        "ACCOUNT",
        "[ACCOUNT]",
        re.compile(
            r"(?<![A-Za-z0-9])[A-Z]{2}\d{2}[A-Z0-9]{11,30}(?![A-Za-z0-9])",
            re.IGNORECASE,
        ),
    ),
    (
        "CARD",
        "[CARD]",
        re.compile(r"(?<![A-Za-z0-9])(?:\d[ -]?){12,18}\d(?![A-Za-z0-9])"),
    ),
    (
        "EMAIL",
        "[EMAIL]",
        re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    ),
    (
        "PHONE",
        "[PHONE]",
        re.compile(
            r"(?<!\w)(?:\+?\d{1,3}[\s.-]?)?"
            r"(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])"
            r"\d{3,4}[\s.-]\d{4}(?!\d)"
        ),
    ),
    (
        "PHONE",
        "[PHONE]",
        re.compile(r"(?<!\w)\+\d{8,15}(?!\d)"),
    ),
    (
        "ACCOUNT",
        "[ACCOUNT]",
        re.compile(r"(?<![A-Za-z0-9])\d{8,24}(?![A-Za-z0-9])"),
    ),
)


class PiiRedactionResult(BaseModel):
    """Outcome of redacting personal identifiers from a text block."""

    model_config = ConfigDict(frozen=True)

    cleaned: str
    redacted_count: int = Field(ge=0)
    categories: list[PiiCategory] = Field(default_factory=list)


def _replace_with_counter(
    pattern: re.Pattern[str],
    placeholder: str,
    text: str,
    counts: dict[PiiCategory, int],
    category: PiiCategory,
) -> str:
    def replace(_: re.Match[str]) -> str:
        counts[category] = counts.get(category, 0) + 1
        return placeholder

    return pattern.sub(replace, text)


def redact_pii(text: str) -> PiiRedactionResult:
    """Redact common personal identifiers while keeping ordinary money text intact.

    Raw input is never logged. Matches are replaced with fixed placeholders so
    downstream prompts and logs do not retain account, card, contact, or ID data.
    """

    counts: dict[PiiCategory, int] = {}
    cleaned = text
    for category, placeholder, pattern in _PATTERNS:
        cleaned = _replace_with_counter(pattern, placeholder, cleaned, counts, category)

    redacted_count = sum(counts.values())
    categories = [category for category in _CATEGORY_ORDER if counts.get(category, 0) > 0]
    return PiiRedactionResult(
        cleaned=cleaned,
        redacted_count=redacted_count,
        categories=categories,
    )
