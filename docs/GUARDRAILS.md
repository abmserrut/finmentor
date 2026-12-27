# Regression Guardrails

Concise map of solved regressions and the exact automated check that prevents each from returning.

| Regression | Prevention hook or guard | Automated check |
| --- | --- | --- |
| Retired Groq model in defaults or deploy config | `Settings.groq_model` defaults to `openai/gpt-oss-120b`; `render.yaml` and `.env.example` stay aligned | `services/api/tests/test_deploy_configs.py::test_default_groq_model_is_not_retired_and_matches_deploy_configs` |
| Render cold start exceeds Tutor API abort timer | `resolveTutorRequestTimeoutMs(true)` uses `60000` ms for external `VITE_TUTOR_API_URL`; local relative calls stay at `18000` ms | `src/services/mentorService.test.ts::uses a 60s timeout for the external Tutor API and keeps 18s for local calls` |
| Raw snake_case `warningFlag` leaks into UI | `mapTutorWarningFlag` maps backend flags through `UI_COPY.tutor.warnings` before rendering | `src/services/mentorService.test.ts::localizes raw backend error flags on failed online calls` and `e2e/smoke-and-flows.spec.ts::renders crisp Tutor answers with collapsed sources and suggestions toggle` |
| Greetings or thanks trigger irrelevant RAG cards | `detect_small_talk_intent` runs before retrieval and provider calls in `orchestrate_tutor_ask` | `services/api/tests/test_tutor_router.py::test_greetings_and_thanks_skip_rag_citations_and_provider` |
| Safe provider failure logging loses fallback cause or leaks secrets | `_post` raises `ProviderError` with safe status and reason; `_safe_provider_failure_reason` logs `type(exc).__name__` plus that reason only | `services/api/tests/test_tutor_router.py::test_provider_failure_logs_safe_status_and_reason_without_secrets` |
| Privacy controls blocked behind floating Tutor drawer | `handleOpenPrivacyFromDrawer` closes the drawer and clears prefill before navigation; `useDialog` releases inert state | `e2e/smoke-and-flows.spec.ts::opens Privacy from the floating Tutor drawer and keeps controls interactive` |
| Placeholder backup copy or non-working privacy buttons | `HubAboutPrivacyViews.tsx` exposes only current Local-Only, JSON backup, local snapshot, and erase controls | `e2e/smoke-and-flows.spec.ts::keeps Privacy vault and expanded media attachments accessible without overflow` |
| Render `postgres://` URL rejected by Alembic or async engine | `normalize_database_url` converts Render schemes; `database/migrations/env.py` calls it | `services/api/tests/test_deploy_configs.py::test_normalize_database_url_converts_render_schemes` and `test_alembic_env_normalizes_database_url` |
