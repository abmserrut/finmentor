# FinMentor: Consolidated Audit Report and Decisions (2026-12-27)

- **Reference commit:** `1a65b3f` (`main`, PR #45 on GitHub)
- **Production:** `https://finmentor-three.vercel.app` and `https://finmentor-api.onrender.com`
- **Product direction:** **Option B (Guided Financial Planning Assistant)** as the primary entry experience, supported progressively by dashboards, simulators, and advanced views.

## Approved Human Decisions
1. **F-12 (Extra income):** SUM additional income on top of base salary (example: $2,000 salary + $500 freelance = $2,500). Prevent double-counting when the base salary is logged manually; extraordinary income never auto-promotes to recurring.
2. **F-13 (Subscriptions deletion):** Allow deleting subscriptions in addition to pausing, with confirmation. Deleting removes the item from active lists and future projections while preserving historical transactions.
3. **Delivery order:** PR B (small independent financial-trust PRs) -> PR A (parked on `feat/pr47-natural-chat-memory-and-minimal-tutor` at `ab33f65`) -> PR C (selective `stash@{0}` SEO/OG/Ley 81 recovery) -> PR D (Option B plain-language UX and guided flow) -> PR E (security, proxy rate-limit, backup drill, physical WCAG 2.2 AA & PWA checks).
4. **Archive:** Consolidated audit retained in this file.

## Confirmed Findings & Remediation Plan
- **F-01 (P0, fixed in PR B1):** Removed `max(1, essentials)` from `emergencyMonthsCovered`, `survivalRunwayWeeks`, and `computeInvestmentLadder`. Missing essential expense data now returns `null` (distinct from real `0` savings), keeping advanced investment stages locked and preventing misleading alerts or `.toFixed()` crashes.
- **F-07 (P0, fixed in PR B1):** Reused `getDefaultBudgetPeriod(transactions)` consistently in `TutorDrawer.tsx`, `TeacherView.tsx`, and `tutorSessionService.ts` (which previously used `lastUpdatedIso` or `'all'`).
- **F-02 / F-03 / F-04 / F-08 (P0/P1, parked in PR A `ab33f65`):** Multi-turn `history`, plain-text responses (no raw Markdown), removal of `fallback.mathHighlight` leaking onto live cloud replies, chronological thread with immediate user bubble and thinking status, minimal chrome. Pending 5 updated Playwright selectors.
- **F-05 (resolved in `1a65b3f`):** Replaced retired Groq `llama-3.3-70b-versatile` (`404 model_not_found`) with `openai/gpt-oss-120b`; raised external Tutor API timeout to `60000ms` for Render cold starts (`31.98s`). Live probe confirmed `source=groq`, `warningFlag=None` (`0.91s` / `3.69s`).
- **F-06 (P0, PR B2/B3):** Tighten honest privacy copy and Luhn-check card redaction; run end-to-end PII test with synthetic data.
- **F-09 (P1, PR B2/PR A):** Add word boundaries to offline Tutor regexes (`car`/`auto`).
- **F-12 / F-13 / F-14 (P2, PR B2/B3):** Verify & fix extra income summing, subscription deletion/omission, paused subscriptions and deficit handling in Simulator, and recurring detection date spacing.
- **F-10 / F-11 / F-15 (P1/P2, PR D):** Distinguish unset vs `$0.00`, clarify file-import copy and Local-Only effective state, replace jargon with plain everyday language, separate everyday planning from advanced investing, simplify navigation and add step-by-step guided planning.
- **F-16 (P2, PR E):** Verify Render proxy headers / `X-Forwarded-For` handling for anonymous rate limits, run non-destructive `pg_dump` / `pg_restore` drill, and test WCAG 2.2 AA & PWA offline on physical devices.

## Preserved Strengths (Do Not Rebuild)
- Visual identity, logo, teal palette, dark/light themes, bilingual landing, demo profiles.
- `Local-Only` network gate, `src/hooks/useDialog.ts`, skip link, 5-tab mobile nav, payroll annual ISR math (including 14-pay), local backup/restore, quick log presets, and 4-job green CI.

## Note on Earlier Audits
`docs/audits/RE_AUDIT_REPORT.md` and `docs/audits/REVERSE_ENGINEERING.md` (2026-12-12) are partially superseded (Local-Only, flat tax, demo dates, `useDialog`, and Groq model selection were addressed). Rust/PyO3 runtime parity, full end-to-end PII testing, proxy rate limits, and physical device/screen-reader checks remain pending in PR B2/E.
