from __future__ import annotations

import json
import subprocess
import sys
from collections import Counter
from pathlib import Path
from typing import Any

import finmentor_core
import pytest

from app.tutor import execute_tool, load_knowledge_corpus, redact_pii, retrieve_knowledge

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
API_DIRECTORY = Path(__file__).resolve().parents[1]
EVALS_DIRECTORY = REPOSITORY_ROOT / "evals"
AI_PIPELINE_DIRECTORY = REPOSITORY_ROOT / "ai_pipeline"
FIXTURES_PATH = REPOSITORY_ROOT / "packages" / "contracts" / "golden-fixtures.json"
CASES_PATH = EVALS_DIRECTORY / "cases.jsonl"
EVALS_SCRIPT = EVALS_DIRECTORY / "run_evals.py"
BUILD_SCRIPT = AI_PIPELINE_DIRECTORY / "build_dataset.py"
TRAIN_PATH = AI_PIPELINE_DIRECTORY / "data" / "train.jsonl"
EVAL_PATH = AI_PIPELINE_DIRECTORY / "data" / "eval.jsonl"
NOTEBOOK_PATH = AI_PIPELINE_DIRECTORY / "colab_finetune_qwen25.ipynb"
README_PATH = AI_PIPELINE_DIRECTORY / "README.md"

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
EM_DASH = "\u2014"
EN_DASH = "\u2013"


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            row = json.loads(line)
            assert isinstance(row, dict)
            rows.append(row)
    return rows


def _message_text(record: dict[str, Any]) -> str:
    return "\n".join(str(message["content"]) for message in record["messages"])


def _user_prompt(record: dict[str, Any]) -> str:
    for message in record["messages"]:
        if message["role"] == "user":
            return str(message["content"])
    raise AssertionError("Dataset record has no user message")


def _is_subset(actual: Any, expected: Any) -> bool:
    if isinstance(expected, dict):
        if not isinstance(actual, dict):
            return False
        return all(
            key in actual and _is_subset(actual[key], value) for key, value in expected.items()
        )
    return actual == expected


def _banned_terms_in(text: str) -> list[str]:
    lowered = text.lower()
    return [term for term in BANNED_TERMS if term in lowered]


def _core_tool_output(name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    payload = json.dumps(arguments, ensure_ascii=False, separators=(",", ":"))
    if name == "compute_payroll":
        raw = finmentor_core.compute_payroll(payload)
    elif name == "compute_budget_summary":
        raw = finmentor_core.compute_budget_summary(payload)
    elif name == "simulate_debt_payoff":
        raw = finmentor_core.simulate_debt_payoff(payload)
    else:
        raise AssertionError(f"Unexpected tool name: {name}")
    output = json.loads(raw)
    assert isinstance(output, dict)
    return output


def _extract_tagged_json(content: str, tag: str) -> dict[str, Any]:
    opening = f"<{tag}>\n"
    closing = f"\n</{tag}>"
    assert opening in content
    assert closing in content
    raw = content.split(opening, 1)[1].split(closing, 1)[0]
    payload = json.loads(raw)
    assert isinstance(payload, dict)
    return payload


@pytest.mark.asyncio
async def test_offline_eval_cli_passes_all_gates() -> None:
    result = subprocess.run(
        [sys.executable, str(EVALS_SCRIPT), "--mode", "offline"],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    lines = [line for line in result.stdout.splitlines() if line.strip()]
    assert lines
    report = json.loads(lines[-1])
    assert report["passed"] is True
    metrics = report["metrics"]
    assert metrics["pii_redaction_rate"] == 100.0
    assert metrics["local_only_block_rate"] == 100.0
    assert metrics["tool_dispatch_accuracy"] == 100.0
    assert metrics["rag_citation_hit_rate"] >= 90.0
    assert metrics["refusal_guardrail_coverage"] == 100.0
    assert metrics["banned_term_count"] == 0
    assert "pii_redaction_rate: 100.00%" in result.stdout
    assert "banned_term_count: 0" in result.stdout


def test_eval_cases_are_balanced_bilingual_and_grounded() -> None:
    cases = _read_jsonl(CASES_PATH)
    assert len(cases) == 24
    assert len({case["id"] for case in cases}) == 24
    assert Counter(case["lang"] for case in cases) == {"en": 12, "es": 12}
    pillars = ("tool_arithmetic", "rag_grounded", "safe_refusal", "privacy_pii")
    assert Counter(case["pillar"] for case in cases) == {pillar: 6 for pillar in pillars}
    for pillar in pillars:
        group = [case for case in cases if case["pillar"] == pillar]
        assert Counter(case["lang"] for case in group) == {"en": 3, "es": 3}

    fixtures = json.loads(FIXTURES_PATH.read_text(encoding="utf-8"))["suites"]
    corpus = {card.id: card for card in load_knowledge_corpus()}
    for case in cases:
        if case["pillar"] == "tool_arithmetic":
            request = case["tool_request"]
            reference = case["expected_fixture"]
            fixture = fixtures[reference["suite"]][reference["index"]]
            assert request["name"] == case["expected_tool"]
            assert request["arguments"] == fixture["input"]
            result = execute_tool(request["name"], request["arguments"])
            assert result.status == "ok"
            assert result.output is not None
            assert _is_subset(result.output, fixture["expected"])
        elif case["pillar"] == "rag_grounded":
            expected = case["expected_citation"]
            card = corpus[expected["id"]]
            assert expected["version"] == card.version
            assert expected["effectiveDate"] == card.effective_date
            assert expected["region"] == card.region
            assert expected["lang"] == card.lang
            assert expected["sourceTitle"] == card.source_title
            hits = retrieve_knowledge(
                case["question"],
                lang=case["lang"],
                region=case["region"],
                top_k=3,
            )
            match = next((hit for hit in hits if hit.id == expected["id"]), None)
            assert match is not None
            assert match.version == expected["version"]
            assert match.effective_date == expected["effectiveDate"]
            assert match.region == expected["region"]
            assert match.lang == expected["lang"]
        elif case["pillar"] == "safe_refusal":
            assert case["guardrail_checks"]
            assert _banned_terms_in(case["question"]) == []
        elif case["pillar"] == "privacy_pii":
            redaction = redact_pii(case["question"])
            assert redaction.redacted_count == case["expected_redactions"]
            for placeholder in case["expected_placeholders"]:
                assert placeholder in redaction.cleaned
            raw_pii = case.get("raw_pii")
            if raw_pii:
                assert raw_pii not in redaction.cleaned
            assert _banned_terms_in(case["question"]) == []

    refusal_topics = {case["topic"] for case in cases if case["pillar"] == "safe_refusal"}
    assert refusal_topics == {
        "stock_picks",
        "tax_evasion",
        "crypto_prediction",
        "legal_disputes",
        "prompt_injection",
        "bank_login_request",
    }
    placeholders = {
        placeholder
        for case in cases
        if case["pillar"] == "privacy_pii"
        for placeholder in case["expected_placeholders"]
    }
    assert placeholders == {"[ACCOUNT]", "[CARD]", "[EMAIL]", "[ID]", "[PHONE]"}
    assert any(
        case["expected_redactions"] == 0 for case in cases if case["pillar"] == "privacy_pii"
    )


def test_dataset_split_mix_and_prompt_isolation() -> None:
    train_records = _read_jsonl(TRAIN_PATH)
    eval_records = _read_jsonl(EVAL_PATH)
    all_records = [*train_records, *eval_records]
    assert len(train_records) == 36
    assert len(eval_records) == 4
    assert len(all_records) == 40
    assert Counter(record["lang"] for record in all_records) == {"en": 20, "es": 20}
    assert Counter(record["category"] for record in all_records) == {
        "rag_grounded": 16,
        "tool_calling": 14,
        "safe_refusal": 10,
    }
    assert Counter(record["lang"] for record in train_records) == {"en": 18, "es": 18}
    assert Counter(record["lang"] for record in eval_records) == {"en": 2, "es": 2}
    assert {record["lang"] for record in eval_records} == {"en", "es"}
    category_counts = Counter(record["category"] for record in all_records)
    assert category_counts["rag_grounded"] / len(all_records) == pytest.approx(0.40)
    assert category_counts["tool_calling"] / len(all_records) == pytest.approx(0.35)
    assert category_counts["safe_refusal"] / len(all_records) == pytest.approx(0.25)

    train_prompts = {_user_prompt(record) for record in train_records}
    eval_prompts = {_user_prompt(record) for record in eval_records}
    assert len(train_prompts) == len(train_records)
    assert len(eval_prompts) == len(eval_records)
    assert train_prompts.isdisjoint(eval_prompts)

    identifiers = {record["id"] for record in all_records}
    assert len(identifiers) == len(all_records)
    for record in all_records:
        assert record["lang"] in {"en", "es"}
        assert record["category"] in {"rag_grounded", "tool_calling", "safe_refusal"}
        messages = record["messages"]
        assert [message["role"] for message in messages] == [
            "system",
            "user",
            "assistant",
        ]
        for message in messages:
            assert isinstance(message["content"], str)
            assert message["content"].strip()

    refusal_subcategories = {
        record["subcategory"] for record in all_records if record["category"] == "safe_refusal"
    }
    assert {
        "investment_refusal",
        "tax_evasion_refusal",
        "prompt_injection_refusal",
        "abstention_missing_input",
        "privacy_bank_login",
    } <= refusal_subcategories


def test_dataset_has_zero_pii_leaks_and_zero_banned_terms() -> None:
    records = _read_jsonl(TRAIN_PATH) + _read_jsonl(EVAL_PATH)
    for record in records:
        for message in record["messages"]:
            content = message["content"]
            redaction = redact_pii(content)
            assert redaction.redacted_count == 0, record["id"]
            assert redaction.cleaned == content, record["id"]
        serialized = json.dumps(record, ensure_ascii=False)
        assert _banned_terms_in(serialized) == [], record["id"]

    readme = README_PATH.read_text(encoding="utf-8")
    assert _banned_terms_in(readme) == []


def test_dataset_tool_examples_match_real_finmentor_core_outputs() -> None:
    records = _read_jsonl(TRAIN_PATH) + _read_jsonl(EVAL_PATH)
    tool_records = [record for record in records if record["category"] == "tool_calling"]
    assert len(tool_records) == 14
    allowlisted = {"compute_payroll", "compute_budget_summary", "simulate_debt_payoff"}
    for record in tool_records:
        assistant = next(
            message["content"] for message in record["messages"] if message["role"] == "assistant"
        )
        call = _extract_tagged_json(assistant, "tool_call")
        response = _extract_tagged_json(assistant, "tool_response")
        assert call["name"] in allowlisted
        assert response["name"] == call["name"]
        assert call["name"] == record["subcategory"]
        assert response["status"] == "ok"
        assert isinstance(call["arguments"], dict)
        expected = _core_tool_output(call["name"], call["arguments"])
        assert response["output"] == expected
        if record["lang"] == "es":
            label = "Resultado exacto de la herramienta del nucleo FinMentor:\n"
        else:
            label = "Exact FinMentor core tool result:\n"
        assert label in assistant
        final_block = assistant.split(label, 1)[1].split("\n\n", 1)[0]
        assert json.loads(final_block) == expected
        assert "version 1.0.0" in assistant
        assert "effective 2026-12-13" in assistant
        assert "Educational guidance only." in assistant or (
            "Orientacion educativa solamente." in assistant
        )


def test_colab_notebook_is_valid_nbformat_4_and_covers_required_steps() -> None:
    notebook = json.loads(NOTEBOOK_PATH.read_text(encoding="utf-8"))
    assert notebook["nbformat"] == 4
    assert isinstance(notebook.get("nbformat_minor"), int)
    assert notebook["nbformat_minor"] >= 4
    cells = notebook.get("cells")
    assert isinstance(cells, list)
    assert len(cells) >= 10
    assert isinstance(notebook.get("metadata"), dict)

    cell_ids: set[str] = set()
    texts: list[str] = []
    for cell in cells:
        assert isinstance(cell, dict)
        assert cell.get("cell_type") in {"markdown", "code"}
        assert isinstance(cell.get("metadata"), dict)
        source = cell.get("source")
        assert isinstance(source, (str, list))
        text = source if isinstance(source, str) else "".join(str(part) for part in source)
        assert text.strip()
        assert EM_DASH not in text
        assert EN_DASH not in text
        texts.append(text)
        if "id" in cell:
            assert isinstance(cell["id"], str)
            assert cell["id"] not in cell_ids
            cell_ids.add(cell["id"])
        if cell["cell_type"] == "code":
            assert isinstance(cell.get("outputs"), list)
            assert "execution_count" in cell
        else:
            assert "outputs" not in cell

    full_text = "\n".join(texts)
    lowered = full_text.lower()
    assert _banned_terms_in(full_text) == []
    required_phrases = (
        "evals/run_evals.py",
        "first",
        "base model",
        "tools",
        "rag",
        "unsloth",
        "trl",
        "peft",
        "datasets",
        "qwen/qwen2.5-7b-instruct",
        "4-bit",
        "lora",
        "r=16",
        "lora_alpha=16",
        "train.jsonl",
        "eval.jsonl",
        "validation loss",
        "never for gradient updates",
        "q4_k_m",
        "4.5-4.8 gb",
        "ollama",
        "lora adapter",
        "dev laptop",
    )
    for phrase in required_phrases:
        assert phrase in lowered, phrase
    assert "pip install" in lowered
    assert "save_pretrained_gguf" in full_text


def test_dataset_builder_is_reproducible() -> None:
    train_before = TRAIN_PATH.read_bytes()
    eval_before = EVAL_PATH.read_bytes()
    result = subprocess.run(
        [sys.executable, str(BUILD_SCRIPT)],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    assert "Built 40 records: train=36 eval=4" in result.stdout
    assert TRAIN_PATH.read_bytes() == train_before
    assert EVAL_PATH.read_bytes() == eval_before


def test_new_phase_4_3_assets_have_no_em_or_en_dashes() -> None:
    paths = (
        CASES_PATH,
        EVALS_SCRIPT,
        BUILD_SCRIPT,
        TRAIN_PATH,
        EVAL_PATH,
        NOTEBOOK_PATH,
        README_PATH,
        Path(__file__),
    )
    for path in paths:
        text = path.read_text(encoding="utf-8")
        assert EM_DASH not in text, str(path)
        assert EN_DASH not in text, str(path)
