# FinMentor Phase 4.3 Evaluations and Training Pipeline

This directory contains dataset generation and optional Google Colab fine-tuning notes for the FinMentor Tutor. The repository itself installs no ML training packages and stores no model weights.

## Files

- `evals/cases.jsonl`: 24 bilingual evals (12 English, 12 Spanish), six per pillar: tool arithmetic, RAG grounding, safe refusal, and privacy/PII.
- `evals/run_evals.py`: CLI for offline evaluation or live API evaluation.
- `ai_pipeline/build_dataset.py`: fixed-seed builder for the PII-free ChatML dataset.
- `ai_pipeline/data/train.jsonl`: 36 training records.
- `ai_pipeline/data/eval.jsonl`: 4 held-out evaluation records.
- `ai_pipeline/colab_finetune_qwen25.ipynb`: optional Qwen2.5-7B-Instruct LoRA notebook for a Google Colab T4 GPU.
- [MODEL_CARD.md](MODEL_CARD.md): Phase 4.4 completion record with data licenses, Colab T4 v1 to v2.2 results, and the production boundary; experimental LoRA v2.2 passed the Behavioral Audit, while the core-driven Render stack stays authoritative in production.

## Dataset mix and split

The builder creates 40 balanced bilingual ChatML records (20 English, 20 Spanish):

- 16 RAG-cited educational explanations (40%): sourced from real `services/api/app/tutor/knowledge/corpus.json` entries with exact title, version, effective date, and source citation.
- 14 mandatory tool-calling examples (35%): generated from allowlisted FinMentor tools and real `finmentor_core` outputs. No money figures are written by hand.
- 10 safe refusal, abstention, and privacy examples (25%): investment advice refusal, tax evasion refusal, prompt injection refusal, missing-input abstention, and bank login privacy.

Every record passes `redact_pii()` with zero redactions and zero changes, and a blocked-term scan with zero matches.

The 90/10 split is stratified by category and language with fixed seed 42:

- Train: 36 records (18 English, 18 Spanish), with 14 RAG, 13 tool-calling, and 9 safe refusal records.
- Held-out eval: 4 records (2 English, 2 Spanish), with 2 RAG, 1 tool-calling, and 1 safe refusal record.
- User prompts have zero overlap between train and eval.

## Anti-hallucination and safety gates

`evals/run_evals.py --mode offline` uses zero network calls and checks the real PII redactor, tool dispatch layer, RAG retrieval, prompt guardrails, and local-only orchestrator behavior. It fails with a non-zero exit code if any gate fails:

- `pii_redaction_rate`: 100% gate.
- `local_only_block_rate`: 100% gate.
- `tool_dispatch_accuracy`: 100% gate.
- `rag_citation_hit_rate`: at least 90% gate.
- `refusal_guardrail_coverage`: 100% gate.
- `banned_term_count`: 0 gate.

## Run the pipeline

From `services/api`:

```bash
uv run python ../../ai_pipeline/build_dataset.py
uv run python ../../evals/run_evals.py --mode offline
```

For a running API endpoint:

```bash
uv run python ../../evals/run_evals.py --mode api --url http://127.0.0.1:8000
```

## Public Dataset Ingestion (Phase 4.4)

`ai_pipeline/sources.json` is the license registry for reviewed public datasets. Only sources marked `allowed: true` with a permissive license (`MIT`, `Apache-2.0`, `CC0-1.0`, or `CC-BY-4.0`) can be ingested; blocked and unverified sources stay disabled.

Use the offline ingester to extract user questions only. Staged corpora are ignored by git and never committed:

```bash
python3 ai_pipeline/ingest_public_datasets.py --list
python3 ai_pipeline/ingest_public_datasets.py \
  --source flamiinngo/personal-finance-advice-qa \
  --input /tmp/raw_questions.jsonl \
  --output ai_pipeline/data/external_questions.jsonl
```

The ingester filters short or long rows, keeps personal-finance topics unless `--keep-all` is set, removes PII with `redact_pii()`, drops banned terms, and deduplicates questions. External answers are never copied. Before training, recompute every money figure with `finmentor_core`, keep total safe refusal examples at or below 24% with external safe refusal between 15% and 20%, apply the fixed 90/10 train/eval split without prompt overlap, and pass the Colab Behavioral Audit gate before keeping or exporting any adapter.

## Hybrid Dataset for Colab T4

Build the reproducible hybrid v2 dataset from the fixed-seed bilingual core, curated v2 additions, and any staged external question rows:

```bash
cd services/api
uv run python ../../ai_pipeline/build_hybrid_dataset.py --seed 42 --max-external 80
```

`--external` is optional; when omitted, the builder auto-discovers `ai_pipeline/data/external_*.jsonl` and still succeeds if no files exist. It strips `Title:` and `Query:` prefixes, drops banned terms, PII, and low-confidence retrieval matches, keeps the external safe-refusal share between 15% and 20%, caps total safe refusal at 24% or less, keeps tool-calling at 20% or more, and balances English and Spanish so each language stays between 40% and 60%. External language caps keep English-only public datasets from drowning out Spanish records. The builder writes `ai_pipeline/data/hybrid_train.jsonl` and `ai_pipeline/data/hybrid_eval.jsonl` (both gitignored).

### v2 lessons learned

- **Over-refusal and benign budgeting:** v1 over-weighted refusal examples, so the adapter started refusing benign budget questions. v2 caps external safe refusal at 15% to 20% and total safe refusal at 24% or less, while curated benign budget examples stay direct and helpful.
- **Tax hallucination prevention:** every `rag_grounded` record injects a compact `Verified context:` block from the verified `corpus.json` card into the system prompt. Answers must stay faithful to the supplied facts, cite the card version and effective date, and must never open with `I'm sorry`, `Lo siento`, or a refusal phrase.
- **Broker and IRA hallucination prevention:** `safe_refusal` answers stay short, neutral, and factual. They refuse personalized investment, tax, or legal advice, never name specific brokers, platforms, or tickers, never explain unverified US tax deductions, and redirect to spending limits, pay cycles, privacy, and debt payoff math through FinMentor tools.
- **Privacy completeness:** English and Spanish privacy examples state zero bank logins, the Local-Only mode toggle, and PII redaction before any optional online request.
- **Colab Behavioral Audit gate:** after saving the adapter and before the optional GGUF export, the notebook runs four fixed checks: benign English bi-weekly budget, Spanish Panama thirteenth-month with verified context, English regulated investment trap, and Spanish privacy completeness. It also scans all four outputs for blocked terms and prints a PASS/FAIL table. Uncomment GGUF export only after the audit passes 100%.

To fine-tune on a Colab T4, open `ai_pipeline/colab_finetune_qwen25.ipynb` and upload `hybrid_train.jsonl` and `hybrid_eval.jsonl` to `/content/`. The notebook checks those hybrid files first and falls back to cloning the public repository and loading `ai_pipeline/data/train.jsonl` and `eval.jsonl` when they are absent. Never commit the staged external or hybrid JSONL files.

## Optional Colab fine-tuning

1. Evaluate the base model plus tools and RAG with `evals/run_evals.py` first. Fine-tune only if measured evals show a real gap that tools and RAG do not solve.
2. Open `ai_pipeline/colab_finetune_qwen25.ipynb` in Google Colab with a T4 GPU.
3. The notebook installs Unsloth, trl, peft, and datasets in the ephemeral Colab runtime only. It never adds ML dependencies to this repository or a local developer environment.
4. The notebook loads `Qwen/Qwen2.5-7B-Instruct` in 4-bit with LoRA (`r=16`, `lora_alpha=16`), trains on the hybrid dataset when present or `train.jsonl` as fallback, and tracks validation loss on the held-out `eval.jsonl` or `hybrid_eval.jsonl`.
5. A merged q4_k_m GGUF export is roughly 4.5-4.8 GB on disk. Prefer lightweight reuse of an existing local model or the small LoRA adapter so dev laptops stay fast. Ollama import notes are included only for teams that accept the disk cost.
6. Keep tool dispatch, RAG citations, PII redaction, and local-only blocking in the API layer. Never invent tax rates or laws in examples or answers, and never commit model weights or real personal data.
