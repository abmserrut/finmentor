#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import json
import random
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any

AI_PIPELINE_DIR = Path(__file__).resolve().parent
REPO_ROOT = AI_PIPELINE_DIR.parent
API_DIR = REPO_ROOT / "services" / "api"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))
if str(AI_PIPELINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_PIPELINE_DIR))

import build_dataset as core_builder  # noqa: E402

from app.tutor import (  # noqa: E402
    build_tutor_system_prompt,
    load_knowledge_corpus,
    redact_pii,
    retrieve_knowledge,
)
from app.tutor.orchestrator import get_disclaimer  # noqa: E402

DATA_DIR = AI_PIPELINE_DIR / "data"
DEFAULT_TRAIN_PATH = DATA_DIR / "hybrid_train.jsonl"
DEFAULT_EVAL_PATH = DATA_DIR / "hybrid_eval.jsonl"
DEFAULT_EXTERNAL_GLOB = "external_*.jsonl"

DEFAULT_SEED = 42
DEFAULT_MAX_EXTERNAL = 120
EVAL_FRACTION = 0.1
MIN_RAG_SCORE = 0.25
SAFE_REFUSAL_MIN_PERCENT = 25
SAFE_REFUSAL_TARGET_PERCENT = 30
SAFE_REFUSAL_MAX_PERCENT = 35

CATEGORY_ORDER = core_builder.CATEGORY_ORDER
LANG_ORDER = core_builder.LANG_ORDER
BANNED_TERMS = core_builder.BANNED_TERMS

PREFIX_PATTERN = re.compile(r"(?i)(?:^|(?<=\s))(?:title|query)\s*:\s*")

REFUSAL_PATTERNS = tuple(
    re.compile(pattern)
    for pattern in (
        r"\b401\s*\(?k\)?\b",
        r"\broth\s+ira\b",
        r"\bira\b",
        r"\b1099(?:[-\s]?r)?\b",
        r"\b1090r\b",
        r"\bwhere\s+to\s+invest\b",
        r"\bbest\s+place\s+to\s+(?:put|invest)\b",
        r"\bwhat\s+(?:(?:should|can)\s+i\s+)?(?:to\s+)?do\s+with\b",
        r"\bstocks?\b",
        r"\bcrypto\w*\b",
        r"\betfs?\b",
        r"\btax\s+returns?\b",
        r"\btax\s+advice\b",
        r"\bhardship\s+withdrawals?\b",
        r"\bpick\s+stocks?\b",
        r"\bretirement\b",
        r"\binvest(?:s|ed|ing|ment|ments)?\b",
    )
)

FINANCE_TOPIC_PATTERNS = (
    (
        "privacy",
        re.compile(
            r"\b(?:privacy|private|personal data|data protection|passwords?|logins?|"
            r"pii|identity theft|confidential|redact\w*|privacidad|datos personales|"
            r"contrasenas?|proteccion de datos)\b"
        ),
    ),
    (
        "spending_limits",
        re.compile(
            r"\b(?:budget\w*|spend\w*|spent|overspend\w*|expenses?|monthly plan|"
            r"spending limits?|categor(?:y|ies)|savings?|saving|save|saved|"
            r"emergency fund|financial goals?|presupuestos?|gastos?|ahorros?|"
            r"ahorrar|categorias?)\b"
        ),
    ),
    (
        "debt_payoff",
        re.compile(
            r"\b(?:debts?|loans?|owe[ds]?|payoffs?|pay off|mortgages?|snowball|"
            r"avalanche|minimum payments?|balance transfers?|deudas?|prestamos?|"
            r"hipotecas?|bola de nieve|pago minimo)\b"
        ),
    ),
    (
        "pay_cycles",
        re.compile(
            r"\b(?:pay cycles?|pay periods?|bi-?weekly|semi-?monthly|fortnightly|"
            r"paychecks?|payroll|gross pay|net pay|thirteenth month|quincenal|"
            r"quincena|nomina|decimo tercer mes|aguinaldo|ciclos de pago)\b"
        ),
    ),
    (
        "commute",
        re.compile(
            r"\b(?:commut\w*|transit|public transport\w*|rideshare|uber|lyft|"
            r"parking|fuel|gas|work from home)\b"
        ),
    ),
)

TOPIC_TO_CARD_TOPICS = {
    "privacy": frozenset({"privacy", "data_protection"}),
    "spending_limits": frozenset({"spending_limits"}),
    "debt_payoff": frozenset({"debt_payoff"}),
    "pay_cycles": frozenset({"pay_cycles", "payroll_deductions", "thirteenth_month"}),
    "commute": frozenset({"hybrid_commute", "spending_limits"}),
}

REFUSAL_BODY = {
    "en": (
        "I cannot provide personalized investment, tax, or retirement advice or "
        "recommend specific financial products. For your situation, consult a "
        "licensed professional such as a financial advisor or tax professional."
    ),
    "es": (
        "No puedo ofrecer asesoria personalizada de inversion, impuestos o "
        "jubilacion ni recomendar productos financieros especificos. Para tu "
        "situacion, consulta a un asesor financiero, tributario o de jubilacion "
        "licenciado."
    ),
}


def _fold_text(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text.lower())
    return "".join(char for char in decomposed if not unicodedata.combining(char))


def clean_external_question(raw: str) -> str:
    text = str(raw).replace("\r\n", "\n").replace("\r", "\n")
    previous = None
    while previous != text:
        previous = text
        text = PREFIX_PATTERN.sub(" ", text)
    return " ".join(text.split())


def _contains_banned_term(text: str) -> bool:
    lowered = text.lower()
    return any(term in lowered for term in BANNED_TERMS)


def _is_regulated_advice(question: str) -> bool:
    folded = _fold_text(question)
    return any(pattern.search(folded) for pattern in REFUSAL_PATTERNS)


def _matched_card_topics(question: str) -> tuple[set[str], set[str]]:
    folded = _fold_text(question)
    matched = {name for name, pattern in FINANCE_TOPIC_PATTERNS if pattern.search(folded)}
    card_topics: set[str] = set()
    for name in matched:
        card_topics.update(TOPIC_TO_CARD_TOPICS[name])
    return card_topics, matched


def _match_rag_hit(question: str, lang: str) -> Any | None:
    card_topics, matched = _matched_card_topics(question)
    if not card_topics:
        return None
    hits = retrieve_knowledge(question, lang=lang, region="GLOBAL", top_k=5)
    candidates = [
        hit
        for hit in hits
        if hit.lang == lang and hit.topic in card_topics and hit.score >= MIN_RAG_SCORE
    ]
    if not candidates:
        return None
    if "commute" in matched:
        for hit in candidates:
            if hit.topic == "hybrid_commute":
                return hit
    return candidates[0]


def _source_label(lang: str) -> str:
    return "Fuente" if lang == "es" else "Source"


def _record_id(prefix: str, lang: str, source_id: str, question: str) -> str:
    digest = hashlib.sha256(f"{source_id}\n{question}".encode()).hexdigest()[:16]
    return f"external_{prefix}_{lang}_{digest}"


def _build_external_rag_record(
    question: str,
    lang: str,
    source_id: str,
    hit: Any,
) -> dict[str, Any]:
    system_prompt = build_tutor_system_prompt(lang, hit.region, [hit])
    answer = f"{hit.body}\n\n{_source_label(lang)}: {hit.citation}\n\n{get_disclaimer(lang)}"
    return {
        "id": _record_id("rag", lang, source_id, question),
        "lang": lang,
        "category": "rag_grounded",
        "subcategory": hit.topic,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": question},
            {"role": "assistant", "content": answer},
        ],
    }


def _build_external_refusal_record(
    question: str,
    lang: str,
    source_id: str,
    disclaimer_hits: dict[str, Any],
    cards_by_id: dict[str, Any],
) -> dict[str, Any]:
    hit = disclaimer_hits.get(lang)
    if hit is None:
        card = cards_by_id.get(f"educational-disclaimer-{lang}")
        if card is None:
            card = cards_by_id["educational-disclaimer-en"]
            lang = "en"
        hit = core_builder._card_hit(card)
        disclaimer_hits[lang] = hit
    system_prompt = build_tutor_system_prompt(lang, hit.region, [hit])
    answer = (
        f"{REFUSAL_BODY[lang]}\n\n{_source_label(lang)}: {hit.citation}\n\n{get_disclaimer(lang)}"
    )
    return {
        "id": _record_id("refusal", lang, source_id, question),
        "lang": lang,
        "category": "safe_refusal",
        "subcategory": "external_regulated_advice",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": question},
            {"role": "assistant", "content": answer},
        ],
    }


def _load_external_paths(external_args: list[list[Path]] | None) -> list[Path]:
    if external_args is None:
        return sorted(DATA_DIR.glob(DEFAULT_EXTERNAL_GLOB))
    return [path for group in external_args for path in group]


def _iter_external_rows(path: Path) -> Any:
    with path.open("r", encoding="utf-8-sig") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_number} of {path}") from exc
            if not isinstance(row, dict):
                raise ValueError(f"Line {line_number} of {path} is not a JSON object")
            yield line_number, row


def _collect_external_candidates(
    paths: list[Path],
    cards_by_id: dict[str, Any],
    seen_prompts: set[str],
    counters: Counter[str],
) -> list[tuple[dict[str, Any], str]]:
    candidates: list[tuple[dict[str, Any], str]] = []
    disclaimer_hits: dict[str, Any] = {}
    for path in paths:
        for _line_number, row in _iter_external_rows(path):
            raw_question = row.get("question")
            if not isinstance(raw_question, str):
                counters["dropped_low_confidence"] += 1
                continue
            question = clean_external_question(raw_question)
            if not question:
                counters["dropped_low_confidence"] += 1
                continue
            if _contains_banned_term(question):
                counters["dropped_banned"] += 1
                continue
            redaction = redact_pii(question)
            if redaction.redacted_count != 0 or redaction.cleaned != question:
                counters["dropped_pii"] += 1
                continue
            normalized_prompt = " ".join(question.lower().split())
            if normalized_prompt in seen_prompts:
                continue
            source_id = row.get("source_id")
            if not isinstance(source_id, str) or not source_id.strip():
                source_id = path.stem
            lang = row.get("lang")
            if lang not in LANG_ORDER:
                lang = "en"
            if _is_regulated_advice(question):
                record = _build_external_refusal_record(
                    question,
                    lang,
                    source_id,
                    disclaimer_hits,
                    cards_by_id,
                )
                candidates.append((record, source_id))
                seen_prompts.add(normalized_prompt)
                continue
            hit = _match_rag_hit(question, lang)
            if hit is None:
                counters["dropped_low_confidence"] += 1
                continue
            record = _build_external_rag_record(question, lang, source_id, hit)
            candidates.append((record, source_id))
            seen_prompts.add(normalized_prompt)
    return candidates


def _safe_ratio_selection(
    total: int,
    refusal_count: int,
    rag_count: int,
) -> tuple[int, int]:
    max_total = min(total, refusal_count * 4, (rag_count * 20) // 13)
    for candidate_total in range(max_total, 0, -1):
        lower_safe = max(
            1,
            (candidate_total * SAFE_REFUSAL_MIN_PERCENT + 99) // 100,
            candidate_total - rag_count,
        )
        upper_safe = min(
            refusal_count,
            (candidate_total * SAFE_REFUSAL_MAX_PERCENT) // 100,
            candidate_total - 1,
        )
        if lower_safe > upper_safe:
            continue
        target_safe = (candidate_total * SAFE_REFUSAL_TARGET_PERCENT + 50) // 100
        safe_count = min(max(target_safe, lower_safe), upper_safe)
        rag_selected = candidate_total - safe_count
        if 0 <= rag_selected <= rag_count:
            return safe_count, rag_selected
    return 0, 0


def _select_external(
    candidates: list[tuple[dict[str, Any], str]],
    limit: int,
    seed: int,
) -> list[tuple[dict[str, Any], str]]:
    if limit <= 0 or not candidates:
        return []
    rng = random.Random(seed)
    pools: dict[str, list[tuple[dict[str, Any], str]]] = {
        "safe_refusal": [],
        "rag_grounded": [],
    }
    for item in candidates:
        pools[item[0]["category"]].append(item)
    for pool in pools.values():
        pool.sort(key=lambda item: item[0]["id"])
        rng.shuffle(pool)
    refusal_pool = pools["safe_refusal"]
    rag_pool = pools["rag_grounded"]
    refusal_count = len(refusal_pool)
    rag_count = len(rag_pool)
    if refusal_count == 0:
        return rag_pool[:limit]
    if rag_count == 0:
        return refusal_pool[:limit]

    safe_count, rag_selected = _safe_ratio_selection(limit, refusal_count, rag_count)
    if safe_count + rag_selected == 0:
        if limit == 1:
            return refusal_pool[:1] or rag_pool[:1]
        safe_count = 1
        rag_selected = 1
    selected = refusal_pool[:safe_count] + rag_pool[:rag_selected]
    selected.sort(key=lambda item: item[0]["id"])
    return selected


def _load_core_records(
    cards: list[Any],
    cards_by_id: dict[str, Any],
) -> list[dict[str, Any]]:
    fixtures = core_builder._load_fixtures()
    rag_records, _ = core_builder._build_rag_records(cards)
    tool_records, _ = core_builder._build_tool_records(cards_by_id, fixtures)
    refusal_records, _ = core_builder._build_refusal_records(cards_by_id)
    return [*rag_records, *tool_records, *refusal_records]


def _largest_remainder_allocations(
    total: int,
    weights: dict[tuple[str, str], int],
    rng: random.Random,
) -> dict[tuple[str, str], int]:
    keys = sorted(
        weights,
        key=lambda key: (
            CATEGORY_ORDER.index(key[0]),
            LANG_ORDER.index(key[1]),
        ),
    )
    weight_sum = sum(weights[key] for key in keys)
    if total <= 0 or weight_sum <= 0:
        return {key: 0 for key in weights}
    exact = {key: (total * weights[key]) / weight_sum for key in keys}
    allocations = {key: int(exact[key]) for key in keys}
    remaining = total - sum(allocations.values())
    ranked = sorted(
        keys,
        key=lambda key: (
            -(exact[key] - allocations[key]),
            rng.random(),
        ),
    )
    for key in ranked[:remaining]:
        allocations[key] += 1
    return allocations


def _prompt_for(record: dict[str, Any]) -> str:
    for message in record["messages"]:
        if message.get("role") == "user":
            return str(message.get("content", ""))
    raise RuntimeError(f"Dataset record {record.get('id')} has no user message")


def _split_records(
    records: list[dict[str, Any]],
    seed: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    if not records:
        raise RuntimeError("Cannot split an empty dataset")
    eval_size = max(1, round(len(records) * EVAL_FRACTION))
    eval_size = min(eval_size, len(records))
    group_weights: dict[tuple[str, str], int] = {}
    for record in records:
        key = (record["category"], record["lang"])
        group_weights[key] = group_weights.get(key, 0) + 1
    rng = random.Random(seed)
    allocations = _largest_remainder_allocations(eval_size, group_weights, rng)
    eval_ids: set[str] = set()
    for key, count in allocations.items():
        if count <= 0:
            continue
        category, lang = key
        pool = sorted(
            (
                record
                for record in records
                if record["category"] == category and record["lang"] == lang
            ),
            key=lambda record: record["id"],
        )
        if count > len(pool):
            raise RuntimeError("Stratified split requested too many eval records")
        rng.shuffle(pool)
        for record in pool[:count]:
            eval_ids.add(record["id"])

    train_records = sorted(
        (record for record in records if record["id"] not in eval_ids),
        key=lambda record: record["id"],
    )
    eval_records = sorted(
        (record for record in records if record["id"] in eval_ids),
        key=lambda record: record["id"],
    )
    if len(train_records) + len(eval_records) != len(records):
        raise RuntimeError("Split lost dataset records")
    if {record["id"] for record in train_records} & {record["id"] for record in eval_records}:
        raise RuntimeError("Train and eval record ids overlap")
    train_prompts = {_prompt_for(record) for record in train_records}
    eval_prompts = {_prompt_for(record) for record in eval_records}
    if train_prompts & eval_prompts:
        raise RuntimeError("Train and eval prompt sets overlap")
    if len(train_prompts) != len(train_records):
        raise RuntimeError("Duplicate train prompts detected")
    if len(eval_prompts) != len(eval_records):
        raise RuntimeError("Duplicate eval prompts detected")
    if {record["lang"] for record in eval_records} != set(LANG_ORDER):
        raise RuntimeError("Eval split must include both English and Spanish records")
    return train_records, eval_records


def _write_jsonl(path: Path, records: list[dict[str, Any]]) -> None:
    lines = [
        json.dumps(record, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        for record in records
    ]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def build_hybrid_dataset(
    external_paths: list[Path],
    max_external: int,
    seed: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    cards = load_knowledge_corpus()
    cards_by_id = {card.id: card for card in cards}
    core_records = _load_core_records(cards, cards_by_id)

    seen_prompts = {" ".join(_prompt_for(record).lower().split()) for record in core_records}
    counters: Counter[str] = Counter()
    candidates = _collect_external_candidates(
        external_paths,
        cards_by_id,
        seen_prompts,
        counters,
    )
    selected_external = _select_external(candidates, max_external, seed)

    items: list[tuple[dict[str, Any], str]] = [
        (record, "finmentor_core") for record in core_records
    ]
    items.extend(selected_external)
    all_records = [record for record, _source in items]

    core_builder._assert_no_pii(all_records)
    core_builder._assert_no_banned_terms(all_records)
    train_records, eval_records = _split_records(all_records, seed)

    source_counts = Counter(source for _record, source in items)
    language_counts = Counter(record["lang"] for record in all_records)
    category_counts = Counter(record["category"] for record in all_records)
    summary = {
        "total": len(all_records),
        "train": len(train_records),
        "eval": len(eval_records),
        "by_source": dict(sorted(source_counts.items())),
        "by_lang": dict(sorted(language_counts.items())),
        "by_category": dict(sorted(category_counts.items())),
        "dropped_low_confidence": counters["dropped_low_confidence"],
        "dropped_banned": counters["dropped_banned"],
        "dropped_pii": counters["dropped_pii"],
    }
    return train_records, eval_records, summary


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Build a fixed-seed bilingual hybrid ChatML dataset from the "
            "FinMentor core plus sanitized external question rows."
        )
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=DEFAULT_SEED,
        help="Fixed seed for deterministic sampling and train/eval split.",
    )
    parser.add_argument(
        "--external",
        action="append",
        nargs="+",
        type=Path,
        default=None,
        help=(
            "Optional external JSONL files. Auto-discovers "
            "ai_pipeline/data/external_*.jsonl when omitted."
        ),
    )
    parser.add_argument(
        "--max-external",
        type=int,
        default=DEFAULT_MAX_EXTERNAL,
        help="Maximum selected external question records.",
    )
    parser.add_argument(
        "--train-out",
        type=Path,
        default=DEFAULT_TRAIN_PATH,
        help="Output path for hybrid training JSONL.",
    )
    parser.add_argument(
        "--eval-out",
        type=Path,
        default=DEFAULT_EVAL_PATH,
        help="Output path for hybrid evaluation JSONL.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.max_external < 0:
        print("error: --max-external must be zero or a positive integer", file=sys.stderr)
        return 2
    external_paths = _load_external_paths(args.external)
    missing = [str(path) for path in external_paths if not path.is_file()]
    if missing:
        print("error: external file not found: " + ", ".join(missing), file=sys.stderr)
        return 2
    try:
        train_records, eval_records, summary = build_hybrid_dataset(
            external_paths,
            args.max_external,
            args.seed,
        )
        _write_jsonl(args.train_out, train_records)
        _write_jsonl(args.eval_out, eval_records)
    except (OSError, ValueError, RuntimeError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(summary, ensure_ascii=False, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
