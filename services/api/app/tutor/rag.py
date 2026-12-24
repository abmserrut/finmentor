from __future__ import annotations

import json
import math
import re
from collections import Counter
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, field_validator

KnowledgeRegion = Literal["PA", "LATAM", "US", "EU", "GLOBAL"]
KnowledgeLanguage = Literal["en", "es"]

_CORPUS_PATH = Path(__file__).resolve().parent / "knowledge" / "corpus.json"
_CARD_ADAPTER = TypeAdapter(list["KnowledgeCard"])
_ACCENT_TRANSLATION = str.maketrans("áéíóúüñ", "aeiouun")
_TOKEN_PATTERN = re.compile(r"[a-z0-9]+")

_STOPWORDS = frozenset(
    {
        "a",
        "al",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "con",
        "de",
        "del",
        "el",
        "en",
        "es",
        "for",
        "from",
        "in",
        "is",
        "it",
        "la",
        "las",
        "lo",
        "los",
        "of",
        "on",
        "or",
        "para",
        "por",
        "que",
        "se",
        "to",
        "un",
        "una",
        "with",
        "y",
    }
)


class KnowledgeCard(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str = Field(min_length=1, max_length=120, pattern=r"^[a-z0-9][a-z0-9_-]*$")
    version: str = Field(min_length=1, max_length=32)
    effective_date: str
    region: KnowledgeRegion
    lang: KnowledgeLanguage
    topic: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=200)
    source_title: str = Field(min_length=1, max_length=240)
    last_verified: str
    body: str = Field(min_length=1, max_length=4000)
    disclaimer_required: bool

    @field_validator("effective_date", "last_verified")
    @classmethod
    def validate_iso_date(cls, value: str) -> str:
        if len(value) != 10:
            raise ValueError("date must use YYYY-MM-DD format")
        date.fromisoformat(value)
        return value


class KnowledgeHit(BaseModel):
    model_config = ConfigDict(frozen=True)

    id: str
    title: str
    body: str
    topic: str
    region: KnowledgeRegion
    lang: KnowledgeLanguage
    version: str
    effective_date: str
    source_title: str
    score: float = Field(ge=0.0, le=1.0)
    citation: str


@lru_cache(maxsize=1)
def load_knowledge_corpus() -> list[KnowledgeCard]:
    """Load, validate, and cache the bilingual knowledge corpus."""

    raw = json.loads(_CORPUS_PATH.read_text(encoding="utf-8"))
    cards = _CARD_ADAPTER.validate_python(raw)
    identifiers = [card.id for card in cards]
    if len(identifiers) != len(set(identifiers)):
        raise ValueError("Knowledge corpus contains duplicate card ids")
    return list(cards)


def _tokenize(text: str) -> list[str]:
    normalized = text.lower().translate(_ACCENT_TRANSLATION)
    return [
        token
        for token in _TOKEN_PATTERN.findall(normalized)
        if len(token) > 1 and token not in _STOPWORDS
    ]


def _citation(card: KnowledgeCard) -> str:
    return (
        f"{card.title} | version {card.version} | "
        f"effective {card.effective_date} | source {card.source_title}"
    )


def retrieve_knowledge(
    query: str,
    lang: str = "es",
    region: str = "GLOBAL",
    top_k: int = 3,
) -> list[KnowledgeHit]:
    """Retrieve relevant bilingual cards using deterministic lexical BM25 ranking."""

    if top_k <= 0 or not query.strip():
        return []

    normalized_lang = lang.strip().lower()
    if normalized_lang not in {"en", "es"}:
        return []

    cards = [card for card in load_knowledge_corpus() if card.lang == normalized_lang]
    if not cards:
        return []

    query_terms = sorted(set(_tokenize(query)))
    if not query_terms:
        return []

    normalized_region = region.strip().upper()
    document_frequencies: Counter[str] = Counter()
    documents: list[tuple[KnowledgeCard, Counter[str], int]] = []
    for card in cards:
        title_tokens = _tokenize(f"{card.title} {card.topic}") * 2
        body_tokens = _tokenize(f"{card.body} {card.source_title}")
        tokens = title_tokens + body_tokens
        counts = Counter(tokens)
        documents.append((card, counts, len(tokens)))
        for term in counts:
            document_frequencies[term] += 1

    document_count = len(documents)
    average_length = sum(length for _, _, length in documents) / max(1, document_count)
    k1 = 1.5
    b = 0.75

    raw_scores: list[tuple[KnowledgeCard, float]] = []
    for card, counts, length in documents:
        raw_score = 0.0
        for term in query_terms:
            frequency = counts.get(term, 0)
            if frequency == 0:
                continue
            df = document_frequencies[term]
            idf = math.log(1.0 + (document_count - df + 0.5) / (df + 0.5))
            denominator = frequency + k1 * (1.0 - b + b * length / average_length)
            raw_score += idf * (frequency * (k1 + 1.0) / denominator)
        if raw_score <= 0.0:
            continue
        if card.region == normalized_region:
            boost = 1.5
        elif card.region == "GLOBAL":
            boost = 1.15
        else:
            boost = 1.0
        raw_scores.append((card, raw_score * boost))

    if not raw_scores:
        return []

    max_score = max(score for _, score in raw_scores)
    ranked = sorted(
        ((card, round(score / max_score, 6)) for card, score in raw_scores),
        key=lambda item: (-item[1], item[0].id),
    )

    hits: list[KnowledgeHit] = []
    for card, normalized_score in ranked[:top_k]:
        hits.append(
            KnowledgeHit(
                id=card.id,
                title=card.title,
                body=card.body,
                topic=card.topic,
                region=card.region,
                lang=card.lang,
                version=card.version,
                effective_date=card.effective_date,
                source_title=card.source_title,
                score=normalized_score,
                citation=_citation(card),
            )
        )
    return hits
