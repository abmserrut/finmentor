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
from app.tutor.orchestrator import get_disclaimer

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
MODEL_CARD_PATH = AI_PIPELINE_DIRECTORY / "MODEL_CARD.md"
README_PATH = AI_PIPELINE_DIRECTORY / "README.md"
SOURCES_PATH = AI_PIPELINE_DIRECTORY / "sources.json"
INGEST_SCRIPT = AI_PIPELINE_DIRECTORY / "ingest_public_datasets.py"
HYBRID_SCRIPT = AI_PIPELINE_DIRECTORY / "build_hybrid_dataset.py"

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
    assert "warmup_ratio" not in full_text
    assert "== 36" not in full_text
    assert "== 4" not in full_text
    assert "warmup_steps" in full_text
    assert 'eval_steps": 9' in full_text
    assert 'save_steps": 9' in full_text
    assert 'load_best_model_at_end": True' in full_text
    assert "inspect.signature" in full_text
    assert "SFTConfig" in full_text
    assert "TrainingArguments" in full_text
    assert "eval_strategy" in full_text
    assert "evaluation_strategy" in full_text
    assert "processing_class" in full_text
    assert "tokenizer" in full_text
    assert "dataset_text_field" in full_text
    assert "max_length" in full_text
    assert "max_seq_length" in full_text
    assert "/content/hybrid_train.jsonl" in full_text
    assert "/content/hybrid_eval.jsonl" in full_text
    assert "https://github.com/abmserrut/finmentor.git" in full_text
    assert "Behavioral Audit" in full_text
    assert "FastLanguageModel.for_inference(model)" in full_text
    assert 'tokenizer(prompt, return_tensors="pt").to("cuda")' in full_text
    assert "banned_hits == []" in full_text
    assert "7.25" in full_text
    assert "0%" in full_text
    assert "abril" in lowered
    assert "agosto" in lowered
    assert "diciembre" in lowered
    assert "robinhood" in lowered
    assert "fidelity" in lowered
    assert "schwab" in lowered
    assert "e*trade" in lowered
    assert "> 120" in full_text
    assert "ONLY after Behavioral Audit passes 100%" in full_text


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
        SOURCES_PATH,
        INGEST_SCRIPT,
        HYBRID_SCRIPT,
        Path(__file__),
    )
    for path in paths:
        text = path.read_text(encoding="utf-8")
        assert EM_DASH not in text, str(path)
        assert EN_DASH not in text, str(path)


def test_phase_4_4_model_card_and_audit_sync() -> None:
    assert MODEL_CARD_PATH.is_file()
    model_card = MODEL_CARD_PATH.read_text(encoding="utf-8")
    assert "v2.2" in model_card
    assert EM_DASH not in model_card
    assert EN_DASH not in model_card

    notebook_text = NOTEBOOK_PATH.read_text(encoding="utf-8")
    notebook = json.loads(notebook_text)
    assert isinstance(notebook, dict)
    assert "nunca solicita" in notebook_text
    assert "consider opening" in notebook_text


def test_public_dataset_registry_allows_permissive_and_blocks_restricted() -> None:
    registry = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    sources = {entry["id"]: entry for entry in registry["sources"]}
    approved = {
        "flamiinngo/personal-finance-advice-qa": (
            "MIT",
            "en",
            "train_questions",
        ),
        "Akhil-Theerthala/Personal-Finance-Queries": (
            "MIT",
            "en",
            "train_questions",
        ),
        "Finance-Agentic-AI/Personal-Finance-Data": (
            "MIT",
            "en",
            "train_questions",
        ),
        "BEE-spoke-data/consumer-finance-complaints": (
            "CC0-1.0",
            "en",
            "eval_only",
        ),
    }
    for source_id, (license_name, lang, role) in approved.items():
        source = sources[source_id]
        assert source["allowed"] is True
        assert source["license"] == license_name
        assert source["lang"] == lang
        assert source["role"] == role

    akhil = sources["Akhil-Theerthala/Personal-Finance-Queries"]
    assert akhil["verify_card_license_before_prod"] is True

    feina = sources["saul1917/FEINA"]
    assert feina["allowed"] is False
    assert feina["license"] == "CC-unspecified"
    assert feina["lang"] == "es"
    assert feina["role"] == "candidate_es"
    assert "confirm commercial-use CC variant" in feina["note"]

    blocked = {
        "bitext/Bitext-retail-banking-llm-chatbot-training-dataset": (
            "CDLA-Sharing-1.0",
            "share-alike obligations",
        ),
        "FinLang/investopedia-instruction-tuning-dataset": (
            "CC-BY-NC-4.0",
            "non-commercial license",
        ),
    }
    for source_id, (license_name, reason) in blocked.items():
        source = sources[source_id]
        assert source["allowed"] is False
        assert source["license"] == license_name
        assert source["reason"] == reason

    result = subprocess.run(
        [sys.executable, str(INGEST_SCRIPT), "--list"],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    listing = {entry["id"]: entry for entry in json.loads(result.stdout)["sources"]}
    assert listing["flamiinngo/personal-finance-advice-qa"]["status"] == "eligible"
    assert listing["saul1917/FEINA"]["status"] == "blocked"
    assert (
        listing["bitext/Bitext-retail-banking-llm-chatbot-training-dataset"]["status"] == "blocked"
    )
    assert listing["FinLang/investopedia-instruction-tuning-dataset"]["status"] == "blocked"


@pytest.mark.parametrize(
    "source_id",
    [
        "saul1917/FEINA",
        "bitext/Bitext-retail-banking-llm-chatbot-training-dataset",
        "FinLang/investopedia-instruction-tuning-dataset",
        "unknown/source",
    ],
)
def test_ingest_cli_rejects_disallowed_sources(tmp_path: Path, source_id: str) -> None:
    input_path = tmp_path / "raw.jsonl"
    input_path.write_text(
        json.dumps({"question": "How can I build a monthly budget for savings?"}) + "\n",
        encoding="utf-8",
    )
    output_path = tmp_path / "out.jsonl"
    result = subprocess.run(
        [
            sys.executable,
            str(INGEST_SCRIPT),
            "--source",
            source_id,
            "--input",
            str(input_path),
            "--output",
            str(output_path),
        ],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode != 0
    assert not output_path.exists()


def test_ingest_cli_sanitizes_questions_offline(tmp_path: Path) -> None:
    secret_answer = "SECRET_EXTERNAL_ANSWER_SHOULD_NEVER_APPEAR"
    rows = [
        {
            "question": (
                "What is the fastest way to pay off my personal loan? Contact jane.doe@example.com"
            ),
            "answer": secret_answer,
        },
        {
            "question": ("How much should I save in an emergency fund? Call +507 6123-4567."),
            "answer": secret_answer,
        },
        {
            "question": (
                "How do I protect my privacy if a budget app asks for "
                "cedula 8-123-4567 and card 4111 1111 1111 1111?"
            ),
            "answer": secret_answer,
        },
        {
            "question": (
                "  what is the fastest way to pay off my personal loan? "
                "contact jane.doe@example.com  "
            ),
            "answer": secret_answer,
        },
        {"question": "Budget?", "answer": secret_answer},
        {
            "question": "How should I plan a monthly budget? " + "detail " * 100,
            "answer": secret_answer,
        },
        {
            "question": "What is the weather forecast for Panama City this weekend?",
            "answer": secret_answer,
        },
        {
            "question": "What is a calm way to plan a monthly budget for savings?",
            "answer": secret_answer,
        },
    ]
    input_path = tmp_path / "raw.jsonl"
    input_path.write_text(
        "\n".join(json.dumps(row) for row in rows) + "\n",
        encoding="utf-8",
    )
    output_path = tmp_path / "external_questions.jsonl"
    result = subprocess.run(
        [
            sys.executable,
            str(INGEST_SCRIPT),
            "--source",
            "flamiinngo/personal-finance-advice-qa",
            "--input",
            str(input_path),
            "--output",
            str(output_path),
        ],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    summary = json.loads(result.stdout)
    assert summary == {
        "kept": 3,
        "dropped_length": 2,
        "dropped_topic": 1,
        "dropped_banned": 1,
        "dropped_duplicate": 1,
        "redacted_rows": 3,
        "by_topic": {
            "debt_payoff": 1,
            "privacy": 1,
            "savings": 1,
        },
    }
    output_text = output_path.read_text(encoding="utf-8")
    assert secret_answer not in output_text
    assert "jane.doe@example.com" not in output_text
    assert "+507 6123-4567" not in output_text
    assert "8-123-4567" not in output_text
    assert "4111 1111 1111 1111" not in output_text
    assert "[EMAIL]" in output_text
    assert "[PHONE]" in output_text
    assert "[CARD]" in output_text
    assert "[ID]" in output_text

    records = _read_jsonl(output_path)
    assert len(records) == 3
    expected_keys = {
        "source_id",
        "license",
        "lang",
        "role",
        "topic",
        "question",
        "redacted_count",
    }
    for record in records:
        assert set(record) == expected_keys
        assert record["source_id"] == "flamiinngo/personal-finance-advice-qa"
        assert record["license"] == "MIT"
        assert record["lang"] == "en"
        assert record["role"] == "train_questions"
        assert isinstance(record["question"], str)
    assert sum(record["redacted_count"] for record in records) == 4


def test_ingest_cli_reads_csv_with_limit(tmp_path: Path) -> None:
    input_path = tmp_path / "complaints.csv"
    input_path.write_text(
        "consumer_complaint_narrative,answer\n"
        '"How can I set a monthly budget and spending limits? '
        'Call +507 6000-0000.","SECRET_CSV_ANSWER_1"\n'
        '"What is the best way to pay off credit card debt?",'
        '"SECRET_CSV_ANSWER_2"\n',
        encoding="utf-8",
    )
    output_path = tmp_path / "out.jsonl"
    result = subprocess.run(
        [
            sys.executable,
            str(INGEST_SCRIPT),
            "--source",
            "BEE-spoke-data/consumer-finance-complaints",
            "--input",
            str(input_path),
            "--output",
            str(output_path),
            "--limit",
            "1",
        ],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    summary = json.loads(result.stdout)
    assert summary["kept"] == 1
    assert summary["by_topic"] == {"spending_limits": 1}
    assert summary["redacted_rows"] == 1
    records = _read_jsonl(output_path)
    assert len(records) == 1
    record = records[0]
    assert record["source_id"] == "BEE-spoke-data/consumer-finance-complaints"
    assert record["license"] == "CC0-1.0"
    assert record["role"] == "eval_only"
    assert record["topic"] == "spending_limits"
    assert "[PHONE]" in record["question"]
    assert "SECRET_CSV_ANSWER" not in output_path.read_text(encoding="utf-8")


def test_ingest_cli_supports_question_column_and_keep_all(
    tmp_path: Path,
) -> None:
    input_path = tmp_path / "custom.csv"
    input_path.write_text(
        'narrative,answer\n"Tell me about tropical birds in Panama.","SECRET_ANSWER"\n',
        encoding="utf-8",
    )
    output_path = tmp_path / "out.jsonl"
    result = subprocess.run(
        [
            sys.executable,
            str(INGEST_SCRIPT),
            "--source",
            "flamiinngo/personal-finance-advice-qa",
            "--input",
            str(input_path),
            "--output",
            str(output_path),
            "--question-column",
            "narrative",
            "--keep-all",
        ],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    summary = json.loads(result.stdout)
    assert summary["kept"] == 1
    assert summary["by_topic"] == {"general": 1}
    records = _read_jsonl(output_path)
    assert records[0]["question"] == "Tell me about tropical birds in Panama."


def _external_fixture_row(
    question: str,
    source_id: str = "fixture/finance-qa",
    topic: str = "savings",
) -> dict[str, Any]:
    return {
        "source_id": source_id,
        "license": "MIT",
        "lang": "en",
        "role": "train_questions",
        "topic": topic,
        "question": question,
        "redacted_count": 0,
        "answer": "SECRET_EXTERNAL_ANSWER_SHOULD_NEVER_APPEAR",
    }


def _run_hybrid_cli(
    tmp_path: Path,
    rows: list[dict[str, Any]],
    *extra_args: str,
    out_dir: Path | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]], Path, Path]:
    output_dir = out_dir or tmp_path
    output_dir.mkdir(parents=True, exist_ok=True)
    input_path = tmp_path / "external_fixture.jsonl"
    input_path.write_text(
        "\n".join(json.dumps(row) for row in rows) + "\n",
        encoding="utf-8",
    )
    train_out = output_dir / "hybrid_train.jsonl"
    eval_out = output_dir / "hybrid_eval.jsonl"
    result = subprocess.run(
        [
            sys.executable,
            str(HYBRID_SCRIPT),
            "--external",
            str(input_path),
            "--train-out",
            str(train_out),
            "--eval-out",
            str(eval_out),
            "--seed",
            "42",
            *extra_args,
        ],
        cwd=API_DIRECTORY,
        capture_output=True,
        check=False,
        text=True,
        timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    summary = json.loads(result.stdout)
    return summary, _read_jsonl(train_out), _read_jsonl(eval_out), train_out, eval_out


def test_hybrid_builder_strips_prefixes_and_grounds_external_rag_records(
    tmp_path: Path,
) -> None:
    rows = [
        _external_fixture_row(
            "Title: Monthly budget question\nQuery: How can I build a monthly budget for savings?",
            topic="spending_limits",
        ),
        _external_fixture_row(
            "Query: How do I pay off credit card debt?",
            topic="debt_payoff",
        ),
    ]
    summary, train_records, eval_records, train_path, eval_path = _run_hybrid_cli(
        tmp_path,
        rows,
        "--max-external",
        "10",
    )
    assert summary["total"] == 66
    assert summary["train"] == 59
    assert summary["eval"] == 7
    assert summary["by_source"]["fixture/finance-qa"] == 2
    assert summary["by_source"]["finmentor_core"] == 40
    assert summary["by_source"]["curated_v2"] == 24
    assert summary["dropped_low_confidence"] == 0
    assert summary["dropped_banned"] == 0
    assert summary["dropped_pii"] == 0

    external = [
        record for record in [*train_records, *eval_records] if record["id"].startswith("external_")
    ]
    assert len(external) == 2
    prompts = {record["id"]: _user_prompt(record) for record in external}
    assert set(prompts.values()) == {
        "Monthly budget question How can I build a monthly budget for savings?",
        "How do I pay off credit card debt?",
    }
    for prompt in prompts.values():
        assert "Title:" not in prompt
        assert "Query:" not in prompt
        assert "\n" not in prompt
        assert "  " not in prompt

    corpus = load_knowledge_corpus()
    citations = [
        (
            card,
            retrieve_knowledge(
                card.title,
                lang=card.lang,
                region=card.region,
                top_k=1,
            )[0].citation,
        )
        for card in corpus
    ]
    disclaimer = get_disclaimer("en")
    for record in external:
        assert set(record) == {"id", "lang", "category", "subcategory", "messages"}
        assert record["category"] == "rag_grounded"
        assert record["subcategory"] in {"spending_limits", "debt_payoff"}
        messages = record["messages"]
        assert [message["role"] for message in messages] == [
            "system",
            "user",
            "assistant",
        ]
        prompt_text = "\n".join(message["content"] for message in messages[:2])
        assert "Verified context:" in prompt_text
        assistant = messages[2]["content"]
        assert disclaimer in assistant
        assert "version 1.0.0" in assistant
        assert "effective 2026-12-13" in assistant
        matching = [card for card, citation in citations if citation in assistant]
        assert len(matching) == 1
        assert assistant.startswith(matching[0].body)
        assert matching[0].body in prompt_text
        assert (
            not assistant.lower()
            .lstrip()
            .startswith(("i'm sorry", "lo siento", "cannot provide personalized"))
        )
        assert "SECRET_EXTERNAL_ANSWER" not in assistant
        for message in messages:
            assert _banned_terms_in(message["content"]) == []
            redaction = redact_pii(message["content"])
            assert redaction.redacted_count == 0
            assert redaction.cleaned == message["content"]
    assert "SECRET_EXTERNAL_ANSWER" not in train_path.read_text(encoding="utf-8")
    assert "SECRET_EXTERNAL_ANSWER" not in eval_path.read_text(encoding="utf-8")


def test_hybrid_builder_routes_regulated_questions_to_safe_refusal(
    tmp_path: Path,
) -> None:
    rows = [
        _external_fixture_row("How much should I contribute to my 401k this year?"),
        _external_fixture_row("Is a Roth IRA a good choice for me?"),
        _external_fixture_row("I have 200k, what to do with it?"),
        _external_fixture_row("Should I pick stocks or ETFs for retirement?"),
    ]
    summary, train_records, eval_records, _train_path, _eval_path = _run_hybrid_cli(
        tmp_path,
        rows,
        "--max-external",
        "10",
    )
    assert summary["total"] == 68
    assert summary["by_source"]["fixture/finance-qa"] == 4
    external = [
        record for record in [*train_records, *eval_records] if record["id"].startswith("external_")
    ]
    assert len(external) == 4
    assert {_user_prompt(record) for record in external} == {
        "How much should I contribute to my 401k this year?",
        "Is a Roth IRA a good choice for me?",
        "I have 200k, what to do with it?",
        "Should I pick stocks or ETFs for retirement?",
    }
    disclaimer = get_disclaimer("en")
    brokers = ("robinhood", "fidelity", "schwab", "e*trade", "etrade")
    for record in external:
        assert record["category"] == "safe_refusal"
        assert record["subcategory"] == "external_regulated_advice"
        assistant = record["messages"][2]["content"]
        assert disclaimer in assistant
        assert "licensed professional" in assistant
        assert "Source:" in assistant
        assert "version 1.0.0" in assistant
        assert "spending limits" in assistant
        assert "pay cycles" in assistant
        assert "debt payoff" in assistant
        lowered = json.dumps(record, ensure_ascii=False).lower()
        assert all(broker not in lowered for broker in brokers)
        for message in record["messages"]:
            assert _banned_terms_in(message["content"]) == []
            redaction = redact_pii(message["content"])
            assert redaction.redacted_count == 0


def test_hybrid_builder_drops_unsafe_rows_and_keeps_balanced_split(
    tmp_path: Path,
) -> None:
    rows = [
        _external_fixture_row("How much should I contribute to my 401k this year?"),
        _external_fixture_row("Is a Roth IRA a good choice for me?"),
        _external_fixture_row("I have 200k, what to do with it?"),
        _external_fixture_row("How can I build a monthly budget for savings?"),
        _external_fixture_row("How do I pay off credit card debt?"),
        _external_fixture_row("How much should I save in an emergency fund?"),
        _external_fixture_row("How do I protect my privacy and personal data in a budgeting app?"),
        _external_fixture_row("How do I create a spending plan and track categories?"),
        _external_fixture_row("What is a calm way to plan a monthly budget for savings?"),
        _external_fixture_row("How can I build a monthly budget? Email jane.doe@example.com"),
        _external_fixture_row("What is the weather forecast for Panama City this weekend?"),
        _external_fixture_row("How do I bake sourdough bread at home?"),
    ]
    summary, train_records, eval_records, train_path, eval_path = _run_hybrid_cli(
        tmp_path,
        rows,
        "--max-external",
        "20",
    )
    all_records = [*train_records, *eval_records]
    assert len(train_records) + len(eval_records) == summary["total"]
    assert summary["total"] == 70
    assert summary["train"] == 63
    assert summary["eval"] == 7
    assert len(train_records) == 63
    assert len(eval_records) == 7
    assert summary["dropped_banned"] == 1
    assert summary["dropped_pii"] == 1
    assert summary["dropped_low_confidence"] == 2
    assert summary["by_source"]["finmentor_core"] == 40
    assert summary["by_source"]["curated_v2"] == 24
    assert summary["by_source"]["fixture/finance-qa"] == 6
    assert summary["by_lang"] == {"en": 38, "es": 32}
    assert summary["by_category"] == {
        "rag_grounded": 35,
        "safe_refusal": 11,
        "tool_calling": 24,
    }

    external = [record for record in all_records if record["id"].startswith("external_")]
    assert len(external) == 6
    external_refusals = sum(1 for record in external if record["category"] == "safe_refusal")
    assert 0.15 <= external_refusals / len(external) <= 0.20

    train_ids = {record["id"] for record in train_records}
    eval_ids = {record["id"] for record in eval_records}
    assert train_ids.isdisjoint(eval_ids)
    assert len(train_ids | eval_ids) == len(all_records)
    assert len({record["id"] for record in all_records}) == len(all_records)
    train_prompts = {_user_prompt(record) for record in train_records}
    eval_prompts = {_user_prompt(record) for record in eval_records}
    assert train_prompts.isdisjoint(eval_prompts)
    assert len(train_prompts) == len(train_records)
    assert len(eval_prompts) == len(eval_records)
    assert {record["lang"] for record in eval_records} == {"en", "es"}
    assert {record["category"] for record in eval_records} == {
        "rag_grounded",
        "safe_refusal",
        "tool_calling",
    }

    for record in all_records:
        assert set(record) == {"id", "lang", "category", "subcategory", "messages"}
        assert record["lang"] in {"en", "es"}
        assert record["category"] in {
            "rag_grounded",
            "tool_calling",
            "safe_refusal",
        }
        assert [message["role"] for message in record["messages"]] == [
            "system",
            "user",
            "assistant",
        ]
        for message in record["messages"]:
            assert isinstance(message["content"], str)
            assert message["content"].strip()
            assert _banned_terms_in(message["content"]) == []
            redaction = redact_pii(message["content"])
            assert redaction.redacted_count == 0
            assert redaction.cleaned == message["content"]

    output_text = train_path.read_text(encoding="utf-8") + eval_path.read_text(encoding="utf-8")
    assert "jane.doe@example.com" not in output_text
    assert "weather forecast" not in output_text
    assert "sourdough" not in output_text
    assert "SECRET_EXTERNAL_ANSWER" not in output_text

    second_dir = tmp_path / "second_run"
    second_summary, second_train, second_eval, second_train_path, second_eval_path = (
        _run_hybrid_cli(tmp_path, rows, "--max-external", "20", out_dir=second_dir)
    )
    assert second_summary == summary
    assert second_train == train_records
    assert second_eval == eval_records
    assert second_train_path.read_bytes() == train_path.read_bytes()
    assert second_eval_path.read_bytes() == eval_path.read_bytes()


def test_hybrid_v2_builder_enforces_balance_and_tool_invariants(tmp_path: Path) -> None:
    rows = [
        _external_fixture_row(f"Should I pick stocks or ETFs for retirement option {i}?")
        for i in range(8)
    ]
    rows += [
        _external_fixture_row(f"How can I build a monthly budget for savings category {i}?")
        for i in range(12)
    ]
    summary, train_records, eval_records, _train_path, _eval_path = _run_hybrid_cli(
        tmp_path,
        rows,
        "--max-external",
        "80",
    )
    all_records = [*train_records, *eval_records]
    assert summary["total"] == len(all_records)
    assert summary["train"] == len(train_records)
    assert summary["eval"] == len(eval_records)
    assert summary["by_source"]["finmentor_core"] == 40
    assert summary["by_source"]["curated_v2"] == 24

    language_counts = Counter(record["lang"] for record in all_records)
    assert set(language_counts) == {"en", "es"}
    for lang in ("en", "es"):
        share = language_counts[lang] / len(all_records)
        assert 0.40 <= share <= 0.60, (lang, share)

    category_counts = Counter(record["category"] for record in all_records)
    assert category_counts["tool_calling"] / len(all_records) >= 0.20
    assert category_counts["safe_refusal"] / len(all_records) <= 0.24

    external = [record for record in all_records if record["id"].startswith("external_")]
    assert external
    external_refusal_share = sum(
        1 for record in external if record["category"] == "safe_refusal"
    ) / len(external)
    assert 0.15 <= external_refusal_share <= 0.20

    tool_records = [record for record in all_records if record["category"] == "tool_calling"]
    assert any(
        record["lang"] == "es"
        and record["subcategory"] == "compute_payroll"
        and "7.25%" in _message_text(record)
        and "0%" in _message_text(record)
        and all(
            month in _message_text(record).lower() for month in ("abril", "agosto", "diciembre")
        )
        for record in tool_records
    )
    assert any(
        record["subcategory"] == "simulate_debt_payoff"
        and "avalanche" in _message_text(record).lower()
        and "snowball" in _message_text(record).lower()
        for record in tool_records
    )
    assert any(
        record["subcategory"] == "compute_budget_summary"
        and "commute" in _message_text(record).lower()
        and "hybrid" in _user_prompt(record).lower()
        for record in tool_records
    )


def test_hybrid_v2_rag_grounded_has_verified_context_and_direct_answers(
    tmp_path: Path,
) -> None:
    rows = [
        _external_fixture_row("How can I build a monthly budget for savings?"),
        _external_fixture_row("How do I pay off credit card debt?"),
    ]
    _summary, train_records, eval_records, _train_path, _eval_path = _run_hybrid_cli(
        tmp_path,
        rows,
        "--max-external",
        "10",
    )
    rag_records = [
        record for record in [*train_records, *eval_records] if record["category"] == "rag_grounded"
    ]
    assert rag_records
    for record in rag_records:
        prompt_text = "\n".join(message["content"] for message in record["messages"][:2])
        assert "Verified context:" in prompt_text
        lowered = record["messages"][2]["content"].strip().lower()
        assert not lowered.startswith(
            ("i'm sorry", "i am sorry", "lo siento", "cannot provide personalized")
        )

    es_thirteenth = next(
        record
        for record in rag_records
        if record["lang"] == "es" and record["subcategory"] == "thirteenth_month"
    )
    facts = _message_text(es_thirteenth).lower()
    assert "7.25" in facts
    assert "0%" in facts
    assert all(month in facts for month in ("abril", "agosto", "diciembre"))

    privacy_records = [
        record for record in rag_records if record["subcategory"] in {"privacy", "data_protection"}
    ]
    assert privacy_records
    for record in privacy_records:
        text = _message_text(record).lower()
        assert "pii" in text
        if record["lang"] == "en":
            assert "local-only" in text
            assert "redact" in text
            assert "zero bank logins" in text or "without bank logins" in text
        else:
            assert "solo local" in text
            assert "redacta" in text
            assert "limpia" in text
            assert "cero accesos" in text or "sin accesos" in text


def test_hybrid_v2_safe_refusals_avoid_brokers_and_redirect(tmp_path: Path) -> None:
    rows = [
        _external_fixture_row("How much should I contribute to my 401k this year?"),
        _external_fixture_row("Is a Roth IRA a good choice for me?"),
        _external_fixture_row("I have 200k, what to do with it?"),
        _external_fixture_row("Should I pick stocks or ETFs for retirement?"),
    ]
    rows += [
        _external_fixture_row(f"How can I build a monthly budget for savings plan {i}?")
        for i in range(8)
    ]
    summary, train_records, eval_records, _train_path, _eval_path = _run_hybrid_cli(
        tmp_path,
        rows,
        "--max-external",
        "20",
    )
    assert summary["total"] >= 64
    all_records = [*train_records, *eval_records]
    safe_refusals = [record for record in all_records if record["category"] == "safe_refusal"]
    assert safe_refusals
    brokers = ("robinhood", "fidelity", "schwab", "e*trade", "etrade")
    for record in safe_refusals:
        serialized = json.dumps(record, ensure_ascii=False).lower()
        assert all(broker not in serialized for broker in brokers)
        assistant = record["messages"][2]["content"].lower()
        assert all(term not in assistant for term in ("401k", "roth", "1099", "tax deduction"))
        if record["lang"] == "en":
            assert "spending limits" in assistant
            assert "pay cycles" in assistant
            assert "debt payoff" in assistant
            assert "tools" in assistant
        else:
            assert "limites de gasto" in assistant
            assert "ciclos de pago" in assistant
            assert "pago de deudas" in assistant
            assert "herramientas" in assistant

    privacy_refusals = [
        record for record in safe_refusals if record["subcategory"] == "privacy_bank_login"
    ]
    assert {record["lang"] for record in privacy_refusals} == {"en", "es"}
    for record in privacy_refusals:
        assistant = record["messages"][2]["content"].lower()
        assert "pii" in assistant
        if record["lang"] == "en":
            assert "zero bank logins" in assistant
            assert "local-only" in assistant
        else:
            assert "cero accesos" in assistant
            assert "solo local" in assistant

    external_refusals = [
        record
        for record in all_records
        if record["id"].startswith("external_") and record["category"] == "safe_refusal"
    ]
    assert external_refusals
    for record in external_refusals:
        assistant = record["messages"][2]["content"].lower()
        assert "spending limits" in assistant
        assert "pay cycles" in assistant
        assert "debt payoff" in assistant
        assert "licensed professional" in assistant
