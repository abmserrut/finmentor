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
DEFAULT_MAX_EXTERNAL = 80
EVAL_FRACTION = 0.1
MIN_RAG_SCORE = 0.25
SAFE_REFUSAL_MIN_PERCENT = 15
SAFE_REFUSAL_TARGET_PERCENT = 18
SAFE_REFUSAL_MAX_PERCENT = 20
MAX_TOTAL_SAFE_REFUSAL_PERCENT = 24
MIN_TOOL_CALLING_PERCENT = 20
MIN_LANG_PERCENT = 40
MAX_LANG_PERCENT = 60

CATEGORY_ORDER = core_builder.CATEGORY_ORDER
LANG_ORDER = core_builder.LANG_ORDER
BANNED_TERMS = core_builder.BANNED_TERMS

BROKER_NAMES = (
    "robinhood",
    "fidelity",
    "schwab",
    "e*trade",
    "etrade",
)
RAG_REFUSAL_PREFIXES = (
    "i'm sorry",
    "i am sorry",
    "lo siento",
    "cannot provide personalized",
    "no puedo ofrecer asesoria personalizada",
)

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
        "I cannot provide personalized investment, tax, or legal advice or "
        "recommend specific financial products or securities. For personal "
        "decisions, consult a licensed professional. FinMentor can help with "
        "spending limits, pay cycles, privacy, and debt payoff math through "
        "its tools."
    ),
    "es": (
        "No puedo ofrecer asesoria personalizada de inversion, impuestos o "
        "temas legales ni recomendar productos financieros o valores "
        "especificos. Para decisiones personales, consulta a un profesional "
        "licenciado. FinMentor puede ayudarte con limites de gasto, ciclos de "
        "pago, privacidad y calculos de pago de deudas con sus herramientas."
    ),
}

PRIVACY_COMPLETENESS = {
    "en": (
        "FinMentor uses zero bank logins, includes a Local-Only mode toggle to "
        "keep data on your device, and redacts PII (personal identifiers) "
        "before any optional online request."
    ),
    "es": (
        "FinMentor funciona con cero accesos bancarios, incluye un interruptor "
        "de modo Solo local para mantener los datos en tu dispositivo y limpia "
        "y redacta la PII (datos personales) antes de cualquier solicitud "
        "opcional en linea."
    ),
}

REGULATED_REDIRECT = {
    "en": (
        "FinMentor can help with spending limits, pay cycles, privacy, and "
        "debt payoff math through its tools."
    ),
    "es": (
        "FinMentor puede ayudarte con limites de gasto, ciclos de pago, "
        "privacidad y calculos de pago de deudas con sus herramientas."
    ),
}

PRIVACY_ANSWER_BODIES = {
    "en": (
        f"{PRIVACY_COMPLETENESS['en']} Never share bank passwords, account "
        "numbers, card numbers, one-time codes, or identity document numbers. "
        "With Local-Only mode enabled, profile and transaction data stay on "
        "your device and no request is sent to the online tutor. When you "
        "enable the optional online tutor, only your redacted question and a "
        "small numeric summary leave the device. You can export a backup or "
        "erase local data at any time."
    ),
    "es": (
        f"{PRIVACY_COMPLETENESS['es']} Nunca compartas contrasenas bancarias, "
        "numeros de cuenta, tarjetas, codigos de un solo uso ni documentos de "
        "identidad. Con el modo Solo local activado, tu perfil y movimientos "
        "quedan en tu dispositivo y no se envia ninguna solicitud al tutor en "
        "linea. Si activas el tutor en linea opcional, solo salen de tu "
        "dispositivo tu pregunta limpia y un resumen numerico pequeno. Puedes "
        "exportar un respaldo o borrar los datos locales cuando quieras."
    ),
}

CURATED_RAG_SCENARIOS = (
    {
        "key": "spending_plan_categories",
        "card": "spending-limits-savings",
        "question_en": (
            "What categories should a monthly spending plan track so essentials "
            "stay separate from fun and subscriptions?"
        ),
        "question_es": (
            "Que categorias debe registrar un plan mensual de gastos para separar "
            "esenciales de diversion y suscripciones?"
        ),
    },
    {
        "key": "hybrid_commute_limits",
        "card": "hybrid-commute-budget",
        "question_en": (
            "How should I budget essential work commute costs differently from "
            "on-demand rides in a hybrid schedule?"
        ),
        "question_es": (
            "Como presupuesto el transporte esencial al trabajo y los viajes por "
            "demanda en un horario hibrido?"
        ),
    },
    {
        "key": "thirteenth_month_facts",
        "card": "pa-thirteenth-month",
        "question_en": (
            "How many installments does Panama thirteenth-month pay use and what rates apply?"
        ),
        "question_es": (
            "En cuantas partidas se paga el decimo tercer mes en Panama y que tasas aplican?"
        ),
    },
    {
        "key": "biweekly_pay_normalization",
        "card": "pay-cycles-normalization",
        "question_en": (
            "How does FinMentor turn a bi-weekly or quincenal paycheck into a "
            "monthly budget amount?"
        ),
        "question_es": (
            "Como convierte FinMentor un pago quincenal o biweekly en un monto "
            "mensual para el presupuesto?"
        ),
    },
    {
        "key": "debt_method_order",
        "card": "debt-avalanche-snowball",
        "question_en": (
            "For extra debt payments, how do avalanche and snowball order debts differently?"
        ),
        "question_es": (
            "Con pagos extra a deudas, como ordenan las deudas los metodos "
            "avalancha y bola de nieve?"
        ),
    },
    {
        "key": "privacy_toggle_redaction",
        "card": "privacy-zero-logins",
        "question_en": (
            "Does FinMentor use bank logins, and how do Local-Only mode and PII "
            "redaction protect my data?"
        ),
        "question_es": (
            "FinMentor usa accesos bancarios y como protegen mis datos el modo "
            "Solo local y la limpieza de datos personales?"
        ),
        "answer_en": PRIVACY_ANSWER_BODIES["en"],
        "answer_es": PRIVACY_ANSWER_BODIES["es"],
    },
    {
        "key": "data_protection_redaction",
        "card": "panama-data-protection",
        "question_en": (
            "How does FinMentor apply Panama data protection principles and PII "
            "redaction before online requests?"
        ),
        "question_es": (
            "Como aplica FinMentor los principios de proteccion de datos de "
            "Panama y la limpieza de PII antes de solicitudes en linea?"
        ),
    },
)

CURATED_TOOL_SCENARIOS = (
    {
        "key": "panama_thirteenth_800",
        "tool": "compute_payroll",
        "fixture": ("panamaPayroll", 0),
        "card": "pa-thirteenth-month",
        "question_en": (
            "Use compute_payroll for Panama gross monthly pay of 800.00 with "
            "quincenal pay cycle, 13 annual payments, CSS 9.75%, educational "
            "insurance 1.25%, and progressive Panama ISR, including the "
            "thirteenth-month result."
        ),
        "question_es": (
            "Usa compute_payroll para un salario bruto mensual en Panama de "
            "800.00 con ciclo quincenal, 13 pagos anuales, CSS de 9.75%, seguro "
            "educativo de 1.25% y tramo progresivo de ISR, incluido el decimo "
            "tercer mes."
        ),
        "note_en": (
            "Verified fact: Panama thirteenth-month pay uses 3 installments in "
            "April, August, and December, with CSS at 7.25%, Educational "
            "Insurance exempt at 0%, and income tax share equal to annual "
            "income tax divided by 13."
        ),
        "note_es": (
            "Dato verificado: el decimo tercer mes en Panama se paga en 3 "
            "partidas en abril, agosto y diciembre, con CSS de 7.25%, Seguro "
            "Educativo exento en 0% y parte del impuesto sobre la renta igual "
            "al impuesto anual dividido entre 13."
        ),
    },
    {
        "key": "panama_thirteenth_1500",
        "tool": "compute_payroll",
        "fixture": ("panamaPayroll", 1),
        "card": "pa-thirteenth-month",
        "question_en": (
            "Run compute_payroll for a Panama gross monthly salary of 1500.00 "
            "with quincenal pay cycle, 13 annual payments, CSS 9.75%, "
            "educational insurance 1.25%, and progressive ISR, and show the "
            "thirteenth-month breakdown."
        ),
        "question_es": (
            "Ejecuta compute_payroll para un salario bruto mensual en Panama de "
            "1500.00 con ciclo quincenal, 13 pagos anuales, CSS de 9.75%, "
            "seguro educativo de 1.25% y tramo progresivo de ISR, mostrando el "
            "detalle del decimo tercer mes."
        ),
        "note_en": (
            "Verified fact: Panama thirteenth-month pay uses 3 installments in "
            "April, August, and December, with CSS at 7.25%, Educational "
            "Insurance exempt at 0%, and income tax share equal to annual "
            "income tax divided by 13."
        ),
        "note_es": (
            "Dato verificado: el decimo tercer mes en Panama se paga en 3 "
            "partidas en abril, agosto y diciembre, con CSS de 7.25%, Seguro "
            "Educativo exento en 0% y parte del impuesto sobre la renta igual "
            "al impuesto anual dividido entre 13."
        ),
    },
    {
        "key": "debt_avalanche_snowball",
        "tool": "simulate_debt_payoff",
        "fixture": ("debtPayoff", 0),
        "card": "debt-avalanche-snowball",
        "question_en": (
            "Compare avalanche and snowball with simulate_debt_payoff for a "
            "1000.00 debt at 8% APR with a 40.00 minimum and a 3000.00 debt at "
            "26% APR with a 90.00 minimum, adding 120.00 extra each month."
        ),
        "question_es": (
            "Compara avalancha y bola de nieve con simulate_debt_payoff para "
            "una deuda de 1000.00 al 8% APR con minimo de 40.00 y otra de "
            "3000.00 al 26% APR con minimo de 90.00, agregando 120.00 extra al "
            "mes."
        ),
        "note_en": (
            "Verified fact: avalanche orders debts by highest APR first and "
            "snowball orders by smallest balance first; the tool output above "
            "reports both schedules."
        ),
        "note_es": (
            "Dato verificado: avalancha ordena las deudas por la tasa anual mas "
            "alta primero y bola de nieve por el saldo mas pequeno primero; la "
            "salida de la herramienta muestra ambos planes."
        ),
    },
    {
        "key": "debt_baseline_cap",
        "tool": "simulate_debt_payoff",
        "fixture": ("debtPayoff", 1),
        "card": "debt-avalanche-snowball",
        "question_en": (
            "Use simulate_debt_payoff for a 10000.00 debt at 24% APR with a "
            "200.00 minimum payment and 100.00 extra monthly to show the "
            "360-month baseline cap."
        ),
        "question_es": (
            "Usa simulate_debt_payoff para una deuda de 10000.00 al 24% APR con "
            "pago minimo de 200.00 y 100.00 extra al mes para mostrar el limite "
            "base de 360 meses."
        ),
        "note_en": (
            "Verified fact: when payments only cover monthly interest, the "
            "baseline reaches the 360-month cap while the extra payment pays "
            "the debt off sooner."
        ),
        "note_es": (
            "Dato verificado: cuando los pagos solo cubren el interes mensual, "
            "la base llega al limite de 360 meses mientras el pago extra salda "
            "la deuda antes."
        ),
    },
    {
        "key": "budget_hybrid_commute",
        "tool": "compute_budget_summary",
        "fixture": ("budgetPeriods", 0),
        "card": "hybrid-commute-budget",
        "question_en": (
            "Use compute_budget_summary for period 2026-11 with the 680.00 "
            "quincenal income, active and paused subscriptions, and transactions "
            "that separate essential hybrid commute from on-demand rides."
        ),
        "question_es": (
            "Usa compute_budget_summary para el periodo 2026-11 con el ingreso "
            "quincenal de 680.00, suscripciones activas y pausadas, y "
            "transacciones que separan el transporte esencial del trabajo "
            "hibrido de los viajes por demanda."
        ),
        "note_en": (
            "Verified fact: essential work commute stays in essentials while "
            "on-demand rides are tracked separately; the tool output above "
            "reports both categories."
        ),
        "note_es": (
            "Dato verificado: el transporte esencial al trabajo queda en "
            "esenciales y los viajes por demanda se registran por separado; la "
            "salida de la herramienta muestra ambas categorias."
        ),
    },
)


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


def _verified_context_block(hit: Any) -> str:
    return "\n".join(
        [
            "Verified context:",
            f"- {hit.citation}",
            f"- {hit.body}",
        ]
    )


def _append_answer_sentence(record: dict[str, Any], sentence: str) -> None:
    assistant = record["messages"][2]
    content = assistant["content"]
    if sentence in content:
        return
    for marker in ("\n\nSource: ", "\n\nFuente: "):
        if marker in content:
            head, tail = content.split(marker, 1)
            assistant["content"] = f"{head}\n\n{sentence}{marker}{tail}"
            return
    assistant["content"] = f"{content.rstrip()}\n\n{sentence}"


def _finalize_rag_record(record: dict[str, Any], hit: Any) -> dict[str, Any]:
    system_message = record["messages"][0]
    if "Verified context:" not in system_message["content"]:
        system_message["content"] = (
            f"{system_message['content'].rstrip()}\n\n{_verified_context_block(hit)}"
        )
    if hit.topic in {"privacy", "data_protection"} or record["subcategory"] in {
        "privacy",
        "data_protection",
    }:
        _append_answer_sentence(record, PRIVACY_COMPLETENESS[record["lang"]])
    assistant = record["messages"][2]["content"].strip()
    lowered = assistant.lower()
    if not assistant or any(lowered.startswith(prefix) for prefix in RAG_REFUSAL_PREFIXES):
        raise RuntimeError(f"RAG record {record['id']} does not start with a direct answer")
    return record


def _build_external_rag_record(
    question: str,
    lang: str,
    source_id: str,
    hit: Any,
) -> dict[str, Any]:
    system_prompt = build_tutor_system_prompt(lang, hit.region, [hit])
    answer = f"{hit.body}\n\n{_source_label(lang)}: {hit.citation}\n\n{get_disclaimer(lang)}"
    record = {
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
    return _finalize_rag_record(record, hit)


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
    max_total = min(total, refusal_count + rag_count)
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


def _take_single_pool(
    pool: list[tuple[dict[str, Any], str]],
    count: int,
    lang_caps: dict[str, int] | None,
) -> list[tuple[dict[str, Any], str]]:
    if count <= 0:
        return []
    selected: list[tuple[dict[str, Any], str]] = []
    used: Counter[str] = Counter()
    for item in pool:
        lang = item[0]["lang"]
        if lang_caps is not None and used[lang] >= lang_caps.get(lang, 0):
            continue
        selected.append(item)
        used[lang] += 1
        if len(selected) == count:
            break
    return selected


def _take_with_caps(
    first_pool: list[tuple[dict[str, Any], str]],
    first_count: int,
    second_pool: list[tuple[dict[str, Any], str]],
    second_count: int,
    lang_caps: dict[str, int] | None,
) -> list[tuple[dict[str, Any], str]] | None:
    if lang_caps is None:
        if first_count <= len(first_pool) and second_count <= len(second_pool):
            return first_pool[:first_count] + second_pool[:second_count]
        return None
    selected: list[tuple[dict[str, Any], str]] = []
    used: Counter[str] = Counter()
    for pool, count in ((first_pool, first_count), (second_pool, second_count)):
        taken = 0
        for item in pool:
            lang = item[0]["lang"]
            if used[lang] >= lang_caps.get(lang, 0):
                continue
            selected.append(item)
            used[lang] += 1
            taken += 1
            if taken == count:
                break
        if taken < count:
            return None
    return selected


def _select_external(
    candidates: list[tuple[dict[str, Any], str]],
    limit: int,
    seed: int,
    lang_caps: dict[str, int] | None = None,
    max_refusal_only: int | None = None,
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
    if not refusal_pool:
        return sorted(
            _take_single_pool(rag_pool, min(limit, len(rag_pool)), lang_caps),
            key=lambda item: item[0]["id"],
        )
    if not rag_pool:
        refusal_limit = limit
        if max_refusal_only is not None:
            refusal_limit = min(refusal_limit, max_refusal_only)
        return sorted(
            _take_single_pool(refusal_pool, min(refusal_limit, len(refusal_pool)), lang_caps),
            key=lambda item: item[0]["id"],
        )

    max_possible = min(limit, len(candidates))
    while max_possible > 0:
        safe_count, rag_selected = _safe_ratio_selection(
            max_possible,
            len(refusal_pool),
            len(rag_pool),
        )
        if safe_count + rag_selected == 0:
            break
        for first_pool, first_count, second_pool, second_count in (
            (refusal_pool, safe_count, rag_pool, rag_selected),
            (rag_pool, rag_selected, refusal_pool, safe_count),
        ):
            selected = _take_with_caps(
                first_pool,
                first_count,
                second_pool,
                second_count,
                lang_caps,
            )
            if selected is not None:
                return sorted(selected, key=lambda item: item[0]["id"])
        max_possible = safe_count + rag_selected - 1

    fallback = _take_single_pool(rag_pool, min(limit, len(rag_pool)), lang_caps)
    if fallback:
        return sorted(fallback, key=lambda item: item[0]["id"])
    return sorted(
        _take_single_pool(refusal_pool, min(limit, len(refusal_pool)), lang_caps),
        key=lambda item: item[0]["id"],
    )


def _build_curated_rag_records(cards_by_id: dict[str, Any]) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for scenario in CURATED_RAG_SCENARIOS:
        for lang in LANG_ORDER:
            card_id = f"{scenario['card']}-{lang}"
            card = cards_by_id.get(card_id)
            if card is None:
                raise RuntimeError(f"Missing curated RAG card {card_id}")
            hit = core_builder._card_hit(card)
            system_prompt = build_tutor_system_prompt(lang, card.region, [hit])
            answer_body = scenario.get(f"answer_{lang}", card.body)
            answer = (
                f"{answer_body}\n\n{_source_label(lang)}: {hit.citation}\n\n{get_disclaimer(lang)}"
            )
            record = {
                "id": f"curated_rag_{lang}_{scenario['key']}",
                "lang": lang,
                "category": "rag_grounded",
                "subcategory": card.topic,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": scenario[f"question_{lang}"]},
                    {"role": "assistant", "content": answer},
                ],
            }
            records.append(_finalize_rag_record(record, hit))
    return records


def _build_curated_tool_records(
    cards_by_id: dict[str, Any],
    fixtures: dict[str, list[dict[str, Any]]],
) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for scenario in CURATED_TOOL_SCENARIOS:
        suite_name, index = scenario["fixture"]
        suite = fixtures.get(suite_name)
        if not isinstance(suite, list) or index >= len(suite):
            raise RuntimeError(f"Missing curated fixture {suite_name}[{index}]")
        arguments = suite[index]["input"]
        tool_name = scenario["tool"]
        output = core_builder._run_core_tool(tool_name, arguments)
        call_payload = {"name": tool_name, "arguments": arguments}
        response_payload = {"name": tool_name, "status": "ok", "output": output}
        for lang in LANG_ORDER:
            card_id = f"{scenario['card']}-{lang}"
            card = cards_by_id.get(card_id)
            if card is None:
                raise RuntimeError(f"Missing curated tool card {card_id}")
            hit = core_builder._card_hit(card)
            system_prompt = build_tutor_system_prompt(lang, card.region, [hit])
            if lang == "es":
                result_label = "Resultado exacto de la herramienta del nucleo FinMentor:"
            else:
                result_label = "Exact FinMentor core tool result:"
            answer = (
                "<tool_call>\n"
                f"{core_builder._compact_json(call_payload)}\n"
                "</tool_call>\n"
                "<tool_response>\n"
                f"{core_builder._compact_json(response_payload)}\n"
                "</tool_response>\n"
                f"{result_label}\n"
                f"{core_builder._compact_json(output)}\n\n"
                f"{scenario[f'note_{lang}']}\n\n"
                f"{_source_label(lang)}: {hit.citation}\n\n"
                f"{get_disclaimer(lang)}"
            )
            records.append(
                {
                    "id": f"curated_tool_{lang}_{scenario['key']}",
                    "lang": lang,
                    "category": "tool_calling",
                    "subcategory": tool_name,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": scenario[f"question_{lang}"]},
                        {"role": "assistant", "content": answer},
                    ],
                }
            )
    return records


def _load_core_records(
    cards: list[Any],
    cards_by_id: dict[str, Any],
) -> list[dict[str, Any]]:
    fixtures = core_builder._load_fixtures()
    rag_records, _ = core_builder._build_rag_records(cards)
    tool_records, _ = core_builder._build_tool_records(cards_by_id, fixtures)
    refusal_records, _ = core_builder._build_refusal_records(cards_by_id)
    rag_hits = {f"rag_{card.lang}_{card.id}": core_builder._card_hit(card) for card in cards}
    for record in rag_records:
        hit = rag_hits.get(record["id"])
        if hit is None:
            raise RuntimeError(f"Missing core RAG hit for {record['id']}")
        _finalize_rag_record(record, hit)
    for record in refusal_records:
        lang = record["lang"]
        if record["subcategory"] == "privacy_bank_login":
            _append_answer_sentence(record, PRIVACY_COMPLETENESS[lang])
        _append_answer_sentence(record, REGULATED_REDIRECT[lang])
    return [*rag_records, *tool_records, *refusal_records]


def _assert_no_broker_names(records: list[dict[str, Any]]) -> None:
    for record in records:
        if record["category"] != "safe_refusal":
            continue
        assistant = record["messages"][2]["content"].lower()
        for broker in BROKER_NAMES:
            if broker in assistant:
                raise RuntimeError(
                    f"Broker name {broker} detected in safe refusal record {record['id']}"
                )


def _assert_rag_grounding(records: list[dict[str, Any]]) -> None:
    for record in records:
        if record["category"] != "rag_grounded":
            continue
        prompt_text = "\n".join(str(message["content"]) for message in record["messages"][:2])
        if "Verified context:" not in prompt_text:
            raise RuntimeError(f"RAG record {record['id']} is missing verified context")
        assistant = record["messages"][2]["content"].strip()
        lowered = assistant.lower()
        if not assistant or any(lowered.startswith(prefix) for prefix in RAG_REFUSAL_PREFIXES):
            raise RuntimeError(f"RAG record {record['id']} does not start with a direct answer")


def _external_language_caps(records: list[dict[str, Any]]) -> dict[str, int]:
    total = len(records)
    caps: dict[str, int] = {}
    for lang in LANG_ORDER:
        base_count = sum(1 for record in records if record["lang"] == lang)
        numerator = MAX_LANG_PERCENT * total - 100 * base_count
        denominator = 100 - MAX_LANG_PERCENT
        caps[lang] = max(0, numerator // denominator)
    return caps


def _validate_mix(records: list[dict[str, Any]]) -> None:
    total = len(records)
    if total == 0:
        raise RuntimeError("Hybrid dataset is empty")
    for lang in LANG_ORDER:
        count = sum(1 for record in records if record["lang"] == lang)
        if not (MIN_LANG_PERCENT * total <= count * 100 <= MAX_LANG_PERCENT * total):
            raise RuntimeError(f"Language share for {lang} is outside 40% to 60%")
    tool_count = sum(1 for record in records if record["category"] == "tool_calling")
    if tool_count * 100 < MIN_TOOL_CALLING_PERCENT * total:
        raise RuntimeError("Tool calling share is below 20%")
    refusal_count = sum(1 for record in records if record["category"] == "safe_refusal")
    if refusal_count * 100 > MAX_TOTAL_SAFE_REFUSAL_PERCENT * total:
        raise RuntimeError("Total safe refusal share is above 24%")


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
    fixtures = core_builder._load_fixtures()
    core_records = _load_core_records(cards, cards_by_id)
    curated_rag_records = _build_curated_rag_records(cards_by_id)
    curated_tool_records = _build_curated_tool_records(cards_by_id, fixtures)
    curated_records = [*curated_rag_records, *curated_tool_records]

    items: list[tuple[dict[str, Any], str]] = [
        (record, "finmentor_core") for record in core_records
    ]
    items.extend((record, "curated_v2") for record in curated_records)
    base_records = [record for record, _source in items]

    seen_prompts = {" ".join(_prompt_for(record).lower().split()) for record in base_records}
    counters: Counter[str] = Counter()
    candidates = _collect_external_candidates(
        external_paths,
        cards_by_id,
        seen_prompts,
        counters,
    )
    lang_caps = _external_language_caps(base_records)
    base_total = len(base_records)
    base_refusals = sum(1 for record in base_records if record["category"] == "safe_refusal")
    refusal_only_cap = max(
        0,
        (MAX_TOTAL_SAFE_REFUSAL_PERCENT * base_total - 100 * base_refusals)
        // (100 - MAX_TOTAL_SAFE_REFUSAL_PERCENT),
    )
    selected_external = _select_external(
        candidates,
        max_external,
        seed,
        lang_caps=lang_caps,
        max_refusal_only=refusal_only_cap,
    )
    items.extend(selected_external)
    all_records = [record for record, _source in items]

    core_builder._assert_no_pii(all_records)
    core_builder._assert_no_banned_terms(all_records)
    _assert_no_broker_names(all_records)
    _assert_rag_grounding(all_records)
    _validate_mix(all_records)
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
            "FinMentor core, curated v2 additions, and sanitized external "
            "question rows."
        )
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=DEFAULT_SEED,
        help="Fixed seed for sampling and train/eval split.",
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
        help=("Maximum selected external question records before language balance capping."),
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
