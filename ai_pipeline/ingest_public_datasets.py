#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
import unicodedata
from collections import Counter
from collections.abc import Callable, Iterable, Iterator
from pathlib import Path
from typing import Any

AI_PIPELINE_DIR = Path(__file__).resolve().parent
REPO_ROOT = AI_PIPELINE_DIR.parent
API_DIR = REPO_ROOT / "services" / "api"
SOURCES_PATH = AI_PIPELINE_DIR / "sources.json"
DEFAULT_OUTPUT_PATH = AI_PIPELINE_DIR / "data" / "external_questions.jsonl"

ALLOWED_LICENSES = frozenset({"MIT", "Apache-2.0", "CC0-1.0", "CC-BY-4.0"})
MIN_QUESTION_LENGTH = 15
MAX_QUESTION_LENGTH = 600
DEFAULT_LIMIT = 500
QUESTION_COLUMNS = (
    "question",
    "query",
    "instruction",
    "prompt",
    "user",
    "text",
    "consumer_complaint_narrative",
)

BANNED_TERMS = (
    "ritmo compartido",
    "calm",
    "calmada",
    "calmo",
    "tranquilo",
    "tranquila",
    "deterministic",
    "determin\u00edstico",
    "deterministico",
    "sobres",
    "envelopes",
)

TOPIC_ORDER = (
    "privacy",
    "pay_cycles",
    "debt_payoff",
    "savings",
    "spending_limits",
    "credit",
)

TOPIC_KEYWORDS = {
    "privacy": (
        "privacy",
        "pii",
        "personal data",
        "password",
        "passwords",
        "login",
        "logins",
        "bank login",
        "identity theft",
        "data protection",
        "confidential",
        "redact",
        "privacidad",
        "datos personales",
        "contrasena",
        "clave",
        "inicio de sesion",
        "robo de identidad",
        "proteccion de datos",
    ),
    "pay_cycles": (
        "pay cycle",
        "pay cycles",
        "pay period",
        "pay periods",
        "biweekly",
        "bi-weekly",
        "semi-monthly",
        "semimonthly",
        "fortnightly",
        "paycheck",
        "paychecks",
        "payroll",
        "gross pay",
        "net pay",
        "thirteenth month",
        "quincenal",
        "quincena",
        "nomina",
        "decimo tercer mes",
        "aguinaldo",
        "ciclo de pago",
        "ciclos de pago",
    ),
    "debt_payoff": (
        "debt",
        "debts",
        "loan",
        "loans",
        "owe",
        "owes",
        "owed",
        "payoff",
        "pay off",
        "mortgage",
        "snowball",
        "avalanche",
        "minimum payment",
        "balance transfer",
        "deuda",
        "deudas",
        "prestamo",
        "prestamos",
        "hipoteca",
        "pagar deuda",
        "bola de nieve",
        "pago minimo",
    ),
    "savings": (
        "saving",
        "savings",
        "save",
        "saved",
        "emergency fund",
        "retirement",
        "401k",
        "investment",
        "investments",
        "invest",
        "investing",
        "ahorro",
        "ahorros",
        "ahorrar",
        "fondo de emergencia",
        "jubilacion",
        "inversion",
        "inversiones",
    ),
    "spending_limits": (
        "budget",
        "budgets",
        "budgeting",
        "spending",
        "spend",
        "spends",
        "overspend",
        "expense",
        "expenses",
        "monthly plan",
        "spending limit",
        "spending limits",
        "category",
        "categories",
        "presupuesto",
        "presupuestos",
        "gasto",
        "gastos",
        "limite de gastos",
        "limites de gastos",
        "categoria",
        "categorias",
    ),
    "credit": (
        "credit",
        "credit score",
        "credit history",
        "credit report",
        "credit card",
        "credit cards",
        "credit utilization",
        "fico",
        "score",
        "credito",
        "tarjeta de credito",
        "tarjetas de credito",
        "historial crediticio",
        "puntaje de credito",
    ),
}


def _normalize_for_matching(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text.lower())
    return "".join(char for char in decomposed if not unicodedata.combining(char))


TOPIC_PATTERNS = {
    topic: tuple(
        re.compile(r"\b" + re.escape(_normalize_for_matching(keyword)) + r"\b")
        for keyword in keywords
    )
    for topic, keywords in TOPIC_KEYWORDS.items()
}


def classify_topic(question: str) -> str:
    normalized = _normalize_for_matching(question)
    best_topic = "general"
    best_score = 0
    for topic in TOPIC_ORDER:
        score = sum(1 for pattern in TOPIC_PATTERNS[topic] if pattern.search(normalized))
        if score > best_score:
            best_score = score
            best_topic = topic
    return best_topic


def _detect_column(columns: Iterable[str]) -> str:
    lookup = {column.lower(): column for column in columns}
    for candidate in QUESTION_COLUMNS:
        if candidate in lookup:
            return lookup[candidate]
    raise ValueError(
        "Could not detect question column. Pass --question-column with one of: "
        + ", ".join(QUESTION_COLUMNS)
    )


def _read_jsonl(path: Path, question_column: str | None) -> Iterator[Any]:
    with path.open("r", encoding="utf-8-sig") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_number} of {path}") from exc
            if not isinstance(record, dict):
                raise ValueError(f"Line {line_number} of {path} is not a JSON object")
            column = question_column or _detect_column(record.keys())
            if column not in record:
                raise ValueError(f"Line {line_number} of {path} is missing column {column!r}")
            yield record[column]


def _read_csv(path: Path, question_column: str | None) -> Iterator[Any]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames is None:
            raise ValueError(f"CSV file {path} has no header row")
        column = question_column or _detect_column(reader.fieldnames)
        if column not in reader.fieldnames:
            raise ValueError(f"CSV file {path} is missing column {column!r}")
        for record in reader:
            yield record.get(column)


def _iter_questions(input_path: Path, question_column: str | None) -> Iterator[Any]:
    suffix = input_path.suffix.lower()
    if suffix == ".jsonl":
        return _read_jsonl(input_path, question_column)
    if suffix == ".csv":
        return _read_csv(input_path, question_column)
    raise ValueError(f"Unsupported input extension {suffix!r}; expected .jsonl or .csv")


def _load_redact_pii() -> Callable[[str], Any]:
    if str(API_DIR) not in sys.path:
        sys.path.insert(0, str(API_DIR))
    from app.tutor import redact_pii

    return redact_pii


def _contains_banned_term(text: str) -> bool:
    lowered = text.lower()
    return any(term in lowered for term in BANNED_TERMS)


def _question_hash(question: str) -> str:
    normalized = " ".join(question.lower().split())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def _load_registry(path: Path = SOURCES_PATH) -> list[dict[str, Any]]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict) or not isinstance(payload.get("sources"), list):
        raise ValueError(f"Invalid registry format in {path}")
    sources: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for entry in payload["sources"]:
        if not isinstance(entry, dict) or not isinstance(entry.get("id"), str):
            raise ValueError(f"Invalid source entry in {path}")
        source_id = entry["id"]
        if source_id in seen_ids:
            raise ValueError(f"Duplicate source id in {path}: {source_id}")
        seen_ids.add(source_id)
        sources.append(entry)
    return sources


def _is_eligible(source: dict[str, Any]) -> bool:
    return source.get("allowed") is True and source.get("license") in ALLOWED_LICENSES


def list_sources(sources: list[dict[str, Any]]) -> None:
    listing: list[dict[str, Any]] = []
    for source in sources:
        eligible = _is_eligible(source)
        item: dict[str, Any] = {
            "id": source["id"],
            "status": "eligible" if eligible else "blocked",
            "allowed": source.get("allowed") is True,
            "eligible": eligible,
            "license": source.get("license"),
            "lang": source.get("lang"),
            "role": source.get("role"),
        }
        if source.get("reason"):
            item["reason"] = source["reason"]
        if source.get("note"):
            item["note"] = source["note"]
        listing.append(item)
    print(json.dumps({"sources": listing}, ensure_ascii=False, indent=2))


def ingest_source(
    source: dict[str, Any],
    input_path: Path,
    output_path: Path,
    *,
    question_column: str | None,
    limit: int,
    keep_all: bool,
) -> dict[str, Any]:
    if limit <= 0:
        raise ValueError("--limit must be a positive integer")
    redact_pii = _load_redact_pii()
    summary: dict[str, Any] = {
        "kept": 0,
        "dropped_length": 0,
        "dropped_topic": 0,
        "dropped_banned": 0,
        "dropped_duplicate": 0,
        "redacted_rows": 0,
    }
    by_topic: Counter[str] = Counter()
    seen_hashes: set[str] = set()
    output_rows: list[dict[str, Any]] = []

    questions = _iter_questions(input_path, question_column)
    while summary["kept"] < limit:
        try:
            raw_question = next(questions)
        except StopIteration:
            break
        question = "" if raw_question is None else str(raw_question).strip()
        if (
            not question
            or len(question) < MIN_QUESTION_LENGTH
            or len(question) > MAX_QUESTION_LENGTH
        ):
            summary["dropped_length"] += 1
            continue
        topic = classify_topic(question)
        if topic == "general" and not keep_all:
            summary["dropped_topic"] += 1
            continue
        redaction = redact_pii(question)
        cleaned = str(redaction.cleaned)
        redacted_count = int(redaction.redacted_count)
        if _contains_banned_term(cleaned):
            summary["dropped_banned"] += 1
            continue
        digest = _question_hash(cleaned)
        if digest in seen_hashes:
            summary["dropped_duplicate"] += 1
            continue
        seen_hashes.add(digest)
        if redacted_count > 0:
            summary["redacted_rows"] += 1
        output_rows.append(
            {
                "source_id": source["id"],
                "license": source["license"],
                "lang": source["lang"],
                "role": source["role"],
                "topic": topic,
                "question": cleaned,
                "redacted_count": redacted_count,
            }
        )
        summary["kept"] += 1
        by_topic[topic] += 1

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="\n") as handle:
        for row in output_rows:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")
    summary["by_topic"] = dict(sorted(by_topic.items()))
    return summary


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Ingest license-approved public dataset question rows."
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="Print registry status and exit.",
    )
    parser.add_argument(
        "--source",
        help="Approved source id from sources.json.",
    )
    parser.add_argument(
        "--input",
        type=Path,
        help="Input .jsonl or .csv file.",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT_PATH,
        help="Output sanitized JSONL path.",
    )
    parser.add_argument(
        "--question-column",
        help="Explicit question column name; auto-detected when omitted.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=DEFAULT_LIMIT,
        help="Maximum kept questions for the source.",
    )
    parser.add_argument(
        "--keep-all",
        action="store_true",
        help="Keep general-topic rows instead of dropping them.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        sources = _load_registry()
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    if args.list:
        list_sources(sources)
        return 0

    if not args.source or args.input is None:
        parser.error("--source and --input are required unless --list is used")
    if args.limit <= 0:
        print("error: --limit must be a positive integer", file=sys.stderr)
        return 2

    by_id = {source["id"]: source for source in sources}
    source = by_id.get(args.source)
    if source is None:
        print(f"error: unknown source id: {args.source}", file=sys.stderr)
        return 2
    if not _is_eligible(source):
        reason = source.get("reason") or "license not approved"
        license_name = source.get("license") or "unknown"
        print(
            f"error: refusing source {args.source} (license={license_name}, reason={reason})",
            file=sys.stderr,
        )
        return 2

    try:
        summary = ingest_source(
            source,
            args.input,
            args.output,
            question_column=args.question_column,
            limit=args.limit,
            keep_all=args.keep_all,
        )
    except (OSError, ValueError, csv.Error, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(summary, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
