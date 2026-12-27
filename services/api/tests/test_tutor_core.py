from __future__ import annotations

import json
from datetime import date
from pathlib import Path
from typing import Any

import finmentor_core
import pytest

from app.tutor import (
    build_small_talk_reply,
    build_tutor_system_prompt,
    detect_small_talk_intent,
    execute_tool,
    get_tool_definitions,
    load_knowledge_corpus,
    redact_pii,
    retrieve_knowledge,
)
from app.tutor.orchestrator import _clean_answer_body

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
FIXTURES = json.loads(
    (REPOSITORY_ROOT / "packages/contracts/golden-fixtures.json").read_text(encoding="utf-8")
)["suites"]
CORPUS_PATH = REPOSITORY_ROOT / "services/api/app/tutor/knowledge/corpus.json"
BANNED_TERMS = ("calm", "deterministic", "sobres", "envelopes", "ritmo compartido")


def assert_subset(actual: dict[str, Any], expected: dict[str, Any]) -> None:
    for key, value in expected.items():
        if isinstance(value, dict):
            assert isinstance(actual.get(key), dict)
            assert_subset(actual[key], value)
        else:
            assert actual.get(key) == value, f"Unexpected {key}: {actual.get(key)!r}"


def test_redact_pii_redacts_accounts_cards_email_phone_and_ids() -> None:
    text = (
        "IBAN PA12 3456 7890 1234 5678 9012, card 4111-1111-1111-1111, "
        "email ana@example.com, phone +507 6000-1234, "
        "cedula 8-123-4567 PE-12-345 E-8-12345 N-20-1234."
    )
    result = redact_pii(text)
    assert "[ACCOUNT]" in result.cleaned
    assert "[CARD]" in result.cleaned
    assert "[EMAIL]" in result.cleaned
    assert "[PHONE]" in result.cleaned
    assert result.cleaned.count("[ID]") == 4
    assert result.redacted_count == 8
    assert result.categories == ["ACCOUNT", "CARD", "EMAIL", "ID", "PHONE"]
    for secret_fragment in (
        "PA12",
        "4111",
        "ana@example.com",
        "6000-1234",
        "8-123-4567",
        "PE-12-345",
        "E-8-12345",
        "N-20-1234",
    ):
        assert secret_fragment not in result.cleaned


def test_redact_pii_preserves_money_dates_and_pay_cycle_text() -> None:
    text = (
        "Mi pago es $1,500.00 cada quincena, 26 pays/year y el presupuesto "
        "del 2026-12-13 es 2,345.67 EUR."
    )
    result = redact_pii(text)
    assert result.cleaned == text
    assert result.redacted_count == 0
    assert result.categories == []


def test_redact_pii_handles_compact_cards_and_accounts() -> None:
    card = redact_pii("card 4111111111111111")
    assert card.cleaned == "card [CARD]"
    assert card.redacted_count == 1
    assert card.categories == ["CARD"]

    account = redact_pii("account 001234567890")
    assert account.cleaned == "account [ACCOUNT]"
    assert account.redacted_count == 1
    assert account.categories == ["ACCOUNT"]


def test_tool_definitions_export_all_three_schemas() -> None:
    definitions = get_tool_definitions()
    assert len(definitions) == 3
    by_name: dict[str, dict[str, Any]] = {}
    for definition in definitions:
        assert definition["type"] == "function"
        function = definition["function"]
        assert set(function) == {"name", "description", "parameters"}
        assert isinstance(function["description"], str)
        parameters = function["parameters"]
        assert parameters["type"] == "object"
        assert isinstance(parameters["properties"], dict)
        by_name[function["name"]] = parameters

    assert set(by_name) == {
        "compute_payroll",
        "compute_budget_summary",
        "simulate_debt_payoff",
    }
    assert {
        "countryCode",
        "payCycle",
        "annualPaymentsCount",
        "amountPerCycle",
        "grossMonthly",
        "inputMode",
        "socialSecurityPct",
        "thirteenthSocialSecurityPct",
        "educationalInsurancePct",
        "flatIncomeTaxPct",
        "useProgressivePanamaIsr",
        "extraDeductions",
    } <= set(by_name["compute_payroll"]["properties"])
    assert {"period", "profile", "subscriptions", "budgets", "transactions"} <= set(
        by_name["compute_budget_summary"]["properties"]
    )
    assert {"debts", "extraMonthlyPayment"} <= set(by_name["simulate_debt_payoff"]["properties"])


@pytest.mark.parametrize(
    "fixture",
    [*FIXTURES["flatRatePayroll"], *FIXTURES["panamaPayroll"]],
    ids=lambda fixture: fixture["id"],
)
def test_compute_payroll_tool_matches_golden_fixture(fixture: dict[str, Any]) -> None:
    result = execute_tool("compute_payroll", fixture["input"])
    assert result.status == "ok"
    assert result.error_code is None
    assert result.output is not None
    assert_subset(result.output, fixture["expected"])


@pytest.mark.parametrize(
    "fixture",
    FIXTURES["budgetPeriods"],
    ids=lambda fixture: fixture["id"],
)
def test_compute_budget_summary_tool_matches_golden_fixture(
    fixture: dict[str, Any],
) -> None:
    result = execute_tool("compute_budget_summary", fixture["input"])
    assert result.status == "ok"
    assert result.error_code is None
    assert result.output is not None
    assert_subset(result.output, fixture["expected"])


@pytest.mark.parametrize(
    "fixture",
    FIXTURES["debtPayoff"],
    ids=lambda fixture: fixture["id"],
)
def test_simulate_debt_payoff_tool_matches_golden_fixture(
    fixture: dict[str, Any],
) -> None:
    result = execute_tool("simulate_debt_payoff", fixture["input"])
    assert result.status == "ok"
    assert result.error_code is None
    assert result.output is not None
    assert_subset(result.output, fixture["expected"])


def test_execute_tool_rejects_unknown_tool_and_invalid_arguments() -> None:
    unknown = execute_tool("delete_database", {})
    assert unknown.status == "error"
    assert unknown.error_code == "unknown_tool"
    assert unknown.output is None

    extra_field = execute_tool("compute_payroll", {"bogus": True})
    assert extra_field.status == "error"
    assert extra_field.error_code == "invalid_arguments"

    missing_required = execute_tool("compute_budget_summary", {"period": "2026-11"})
    assert missing_required.status == "error"
    assert missing_required.error_code == "invalid_arguments"

    invalid_period = execute_tool(
        "compute_budget_summary",
        {"period": "2026-13", "profile": {"incomePerCycle": "1000.00"}},
    )
    assert invalid_period.status == "error"
    assert invalid_period.error_code == "invalid_arguments"

    negative_balance = execute_tool(
        "simulate_debt_payoff",
        {"debts": [{"balance": "-1.00", "apr": 10, "minPayment": "5.00"}]},
    )
    assert negative_balance.status == "error"
    assert negative_balance.error_code == "invalid_arguments"


def test_execute_tool_maps_core_value_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail_core(_: str) -> str:
        raise ValueError("core rejected values")

    monkeypatch.setattr(finmentor_core, "compute_payroll", fail_core)
    result = execute_tool(
        "compute_payroll",
        {"amountPerCycle": "2000.00", "flatIncomeTaxPct": "15"},
    )
    assert result.status == "error"
    assert result.error_code == "core_validation_error"
    assert result.error_message == "core rejected values"


def test_corpus_has_valid_unique_bilingual_cards_and_no_banned_terms() -> None:
    raw_cards = json.loads(CORPUS_PATH.read_text(encoding="utf-8"))
    assert isinstance(raw_cards, list)
    assert len(raw_cards) >= 12

    required_fields = {
        "id",
        "version",
        "effective_date",
        "region",
        "lang",
        "topic",
        "title",
        "source_title",
        "last_verified",
        "body",
        "disclaimer_required",
    }
    expected_regions = {"PA", "LATAM", "US", "EU", "GLOBAL"}
    expected_topics = {
        "payroll_deductions",
        "thirteenth_month",
        "pay_cycles",
        "debt_payoff",
        "spending_limits",
        "hybrid_commute",
        "privacy",
        "data_protection",
        "disclaimer",
    }
    seen_ids: set[str] = set()
    topics_by_lang: dict[str, set[str]] = {"en": set(), "es": set()}

    for card in raw_cards:
        assert required_fields <= set(card)
        assert card["region"] in expected_regions
        assert card["lang"] in {"en", "es"}
        assert isinstance(card["disclaimer_required"], bool)
        date.fromisoformat(card["effective_date"])
        date.fromisoformat(card["last_verified"])
        assert card["id"] not in seen_ids
        seen_ids.add(card["id"])
        topics_by_lang[card["lang"]].add(card["topic"])

        serialized = json.dumps(card, ensure_ascii=False).lower()
        for banned_term in BANNED_TERMS:
            assert banned_term not in serialized

    assert expected_topics <= topics_by_lang["en"]
    assert expected_topics <= topics_by_lang["es"]
    cards = load_knowledge_corpus()
    assert len(cards) == len(raw_cards)
    assert load_knowledge_corpus() is cards


def test_retrieve_knowledge_filters_by_language() -> None:
    en_hits = retrieve_knowledge(
        "payroll deductions and income tax",
        lang="en",
        region="PA",
        top_k=5,
    )
    assert en_hits
    assert all(hit.lang == "en" for hit in en_hits)

    es_hits = retrieve_knowledge(
        "deducciones de nomina Panama",
        lang="es",
        region="PA",
        top_k=5,
    )
    assert es_hits
    assert all(hit.lang == "es" for hit in es_hits)

    thirteenth = retrieve_knowledge(
        "decimo tercer mes Panama",
        lang="es",
        region="PA",
        top_k=1,
    )
    assert thirteenth[0].id == "pa-thirteenth-month-es"

    assert retrieve_knowledge("payroll", lang="fr", region="PA") == []
    assert retrieve_knowledge("   ", lang="en", region="PA") == []


def test_retrieve_knowledge_biases_region_ranking() -> None:
    query = "privacy data protection local only"
    pa_hits = retrieve_knowledge(query, lang="en", region="PA", top_k=3)
    global_hits = retrieve_knowledge(query, lang="en", region="GLOBAL", top_k=3)
    assert pa_hits[0].id == "panama-data-protection-en"
    assert global_hits[0].id == "privacy-zero-logins-en"

    pa_scores = {
        hit.id: hit.score for hit in retrieve_knowledge(query, lang="en", region="PA", top_k=100)
    }
    global_scores = {
        hit.id: hit.score
        for hit in retrieve_knowledge(query, lang="en", region="GLOBAL", top_k=100)
    }
    assert pa_scores["panama-data-protection-en"] > global_scores["panama-data-protection-en"]
    assert global_scores["privacy-zero-logins-en"] > pa_scores["privacy-zero-logins-en"]


def test_retrieve_knowledge_is_deterministic_and_bounded() -> None:
    first = retrieve_knowledge("debt avalanche snowball", lang="en", region="GLOBAL", top_k=3)
    second = retrieve_knowledge("debt avalanche snowball", lang="en", region="GLOBAL", top_k=3)
    assert [(hit.id, hit.score) for hit in first] == [(hit.id, hit.score) for hit in second]
    assert first[0].id == "debt-avalanche-snowball-en"
    assert all(0.0 <= hit.score <= 1.0 for hit in first)
    assert [hit.score for hit in first] == sorted(
        (hit.score for hit in first),
        reverse=True,
    )
    assert len(retrieve_knowledge("privacy", lang="en", region="PA", top_k=1)) == 1
    assert retrieve_knowledge("privacy", lang="en", region="PA", top_k=0) == []
    all_hits = retrieve_knowledge("privacy", lang="en", region="PA", top_k=100)
    assert len(all_hits) <= len(load_knowledge_corpus())


def test_retrieve_knowledge_formats_full_citations() -> None:
    hits = retrieve_knowledge("Ley 81 data protection", lang="en", region="PA", top_k=1)
    assert hits
    hit = hits[0]
    assert hit.id == "panama-data-protection-en"
    for citation_part in (
        hit.title,
        hit.version,
        hit.effective_date,
        hit.source_title,
    ):
        assert citation_part in hit.citation


def _assert_common_prompt_guardrails(prompt: str, hits: list[Any]) -> None:
    lowered = prompt.lower()
    for required in (
        "never calculate money in prose",
        "compute_payroll",
        "compute_budget_summary",
        "simulate_debt_payoff",
        "passwords",
        "bank logins",
        "account numbers",
        "source title",
        "version",
        "effective date",
        "do not invent tax rates",
        "refuse personalized legal, tax, or",
        "educational guidance only",
        "do not guarantee returns or outcomes",
    ):
        assert required in lowered
    for hit in hits:
        assert hit.citation in prompt
        assert hit.body in prompt
    for banned_term in BANNED_TERMS:
        assert banned_term not in lowered


def test_system_prompt_en_has_guardrails_and_citations() -> None:
    hits = retrieve_knowledge(
        "privacy data protection local only",
        lang="en",
        region="PA",
        top_k=2,
    )
    prompt = build_tutor_system_prompt("en", "PA", hits)
    assert "Respond in plain everyday English." in prompt
    _assert_common_prompt_guardrails(prompt, hits)


def test_system_prompt_es_has_guardrails_and_citations() -> None:
    hits = retrieve_knowledge(
        "decimo tercer mes Panama",
        lang="es",
        region="PA",
        top_k=2,
    )
    prompt = build_tutor_system_prompt("es", "PA", hits)
    lowered = prompt.lower()
    assert "español" in lowered
    assert "nunca calcules dinero en texto" in lowered
    assert "rechaza asesoramiento" in lowered
    _assert_common_prompt_guardrails(prompt, hits)


def test_system_prompt_works_without_retrieved_cards() -> None:
    prompt = build_tutor_system_prompt("en", "GLOBAL", [])
    assert "No knowledge cards were retrieved for this request." in prompt
    for banned_term in BANNED_TERMS:
        assert banned_term not in prompt.lower()


def test_small_talk_detection_handles_greetings_and_thanks() -> None:
    assert detect_small_talk_intent("hola") == "greeting"
    assert detect_small_talk_intent("Buenas tardes") == "greeting"
    assert detect_small_talk_intent("hi, how are you?") == "greeting"
    assert detect_small_talk_intent("gracias") == "thanks"
    assert detect_small_talk_intent("Thanks a lot!") == "thanks"
    assert detect_small_talk_intent("hola, gracias") == "greeting_thanks"
    assert detect_small_talk_intent("hola, quiero entender mi presupuesto") is None
    assert detect_small_talk_intent("Como funciona el decimo tercer mes?") is None

    assert "tutor FinMentor" in build_small_talk_reply("greeting", "es")
    assert "welcome" in build_small_talk_reply("thanks", "en").lower()
    assert "Con gusto" in build_small_talk_reply("greeting_thanks", "es")


def test_clean_answer_body_strips_boilerplate_and_source_metadata() -> None:
    raw_es = (
        "Una respuesta clara y util.\n\n"
        "No se ejecuto ninguna herramienta de calculo para esta solicitud.\n\n"
        "Fuentes:\n"
        "- Guia de nomina | version 1.0.0 | effective 2026-01-01\n\n"
        "Orientacion educativa solamente. Esto no es asesoria legal."
    )
    assert _clean_answer_body(raw_es) == "Una respuesta clara y util."

    raw_en = (
        "No calculation tool was executed for this request.\n\n"
        "A clear answer.\n"
        "Sources: Guia | version 1.0.0 | effective 2026-01-01\n\n"
        "Educational guidance only. Not legal advice."
    )
    assert _clean_answer_body(raw_en) == "A clear answer."


def test_system_prompt_requires_plain_language_and_no_raw_markdown() -> None:
    en = build_tutor_system_prompt("en", "GLOBAL", [])
    assert "warm, clear, concise" in en.lower()
    assert "no ### headings" in en.lower()
    assert "no **bold**" in en.lower()
    assert "backticks" in en.lower()
    assert "|---|" in en

    es = build_tutor_system_prompt("es", "GLOBAL", [])
    assert "parrafos cortos" in es.lower()
    assert "sin encabezados ###" in es.lower()
    assert "sin **negrita**" in es.lower()
    assert "|---|" in es
    for banned_term in BANNED_TERMS:
        assert banned_term not in en.lower()
        assert banned_term not in es.lower()
