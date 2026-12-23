<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/readme/hero-light.svg" />
  <img alt="FinMentor: Calm, bank-free personal finance built around real pay cycles" src="docs/assets/readme/hero-light.svg" width="100%" />
</picture>

<br /><br />

**Global, bank-free personal finance, debt analysis, and financial literacy PWA.**<br />
Designed around **Ritmo Compartido** calm clarity: Local-Only by default, exact deterministic math across TypeScript and Rust, and bilingual ES/EN support.

<p>
  <a href="https://github.com/abmserrut/finmentor/actions/workflows/ci.yml">
    <img alt="CI status" src="https://github.com/abmserrut/finmentor/actions/workflows/ci.yml/badge.svg" />
  </a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19.0-086C75?style=flat-square&logo=react&logoColor=F6F8F2" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7.0-086C75?style=flat-square&logo=typescript&logoColor=F6F8F2" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4.3-17343A?style=flat-square&logo=tailwindcss&logoColor=56D4C3" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8.3-17343A?style=flat-square&logo=vite&logoColor=FFC05A" />
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-0.110%2B-17343A?style=flat-square&logo=fastapi&logoColor=7AD692" />
  <img alt="Rust and PyO3" src="https://img.shields.io/badge/Rust_%2B_PyO3-0.27-17343A?style=flat-square&logo=rust&logoColor=FF8176" />
  <img alt="PostgreSQL 16" src="https://img.shields.io/badge/PostgreSQL-16-17343A?style=flat-square&logo=postgresql&logoColor=56D4C3" />
  <img alt="Playwright" src="https://img.shields.io/badge/Playwright-1.66-17343A?style=flat-square&logo=playwright&logoColor=7AD692" />
</p>

<p>
  <a href="#product-demo">Product Demo</a> &middot;
  <a href="#what-makes-finmentor-different">Features</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#quality--verification">Quality &amp; CI</a> &middot;
  <a href="#privacy--educational-disclaimer">Privacy</a> &middot;
  <a href="#roadmap">Roadmap</a>
</p>

</div>

<p align="center">
  <img alt="" src="docs/assets/readme/divider.svg" width="100%" />
</p>

## Product Demo

Click either preview card below to open the tracked MP4 hero loop. GitHub READMEs do not reliably autoplay relative `<video>` elements, so posters link directly to the video files.

<table>
  <tr>
    <td width="50%" align="center">
      <a href="public/launch/finmentor-hero-loop.mp4">
        <img src="public/launch/finmentor-poster.jpg" alt="FinMentor English hero loop preview" width="100%" />
      </a>
      <br />
      <strong>English Walkthrough Loop</strong> &middot;
      <a href="public/launch/finmentor-hero-loop.mp4">MP4</a> &middot;
      <a href="public/launch/finmentor-captions-en.vtt">Captions (VTT)</a>
    </td>
    <td width="50%" align="center">
      <a href="public/launch/finmentor-hero-loop-es.mp4">
        <img src="public/launch/finmentor-poster-es.jpg" alt="Vista previa del recorrido de FinMentor en espanol" width="100%" />
      </a>
      <br />
      <strong>Spanish Walkthrough Loop</strong> &middot;
      <a href="public/launch/finmentor-hero-loop-es.mp4">MP4</a> &middot;
      <a href="public/launch/finmentor-captions-es.vtt">Subtitulos (VTT)</a>
    </td>
  </tr>
</table>

To render the full narrated 1080p EN and ES launch masters locally with the Playwright + `ffmpeg` pipeline:

```bash
node scripts/build-launch-video.mjs --lang all
```

### Curated Interface Showcase

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/readme/screen-pay-cycles.jpg" alt="FinMentor real pay cycles overview with category envelopes and savings goals" width="100%" />
      <br /><sub><strong>Pay Cycles &amp; Envelopes</strong> &middot; Real deposit cadence, savings goals, and hybrid commute</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/readme/screen-debt-simulator.jpg" alt="FinMentor debt payoff simulator comparing minimums, Avalanche, and Snowball" width="100%" />
      <br /><sub><strong>Debt Simulator</strong> &middot; Minimums vs. Avalanche vs. Snowball with 360-month horizon</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/readme/screen-activity-import.jpg" alt="FinMentor local spreadsheet import with column mapping and redacted account numbers" width="100%" />
      <br /><sub><strong>Private Activity Import</strong> &middot; In-browser parsing with redacted card and account numbers</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/readme/screen-privacy-vault.jpg" alt="FinMentor privacy vault showing Local-Only default, backup export, and restore points" width="100%" />
      <br /><sub><strong>Privacy Vault</strong> &middot; Local-Only default, backup checks, and automatic local snapshots</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img alt="" src="docs/assets/readme/divider.svg" width="100%" />
</p>

## What Makes FinMentor Different

| Principle | How It Works in This Repo |
| :--- | :--- |
| **Zero bank logins** | No Plaid-style aggregators, no bank passwords, no third-party account scraping. Start with a sample persona or import local CSV/XLSX statements. |
| **Local-Only by default** | Keeping `localOnly` enabled blocks outbound requests to `/api/mentor`, cloud sync, and analytics. Verified directly in Playwright E2E tests. |
| **Real pay cycles** | Native support for `quincenal` (24/yr), `biweekly` (26/yr), `monthly_12` (12/yr), and `monthly_14` (14/yr), with 10 payroll presets (`PA`, `MX`, `CO`, `BR`, `AR`, `UY`, `ES`, `US`, `EU`, `CUSTOM`). |
| **Hybrid commute envelopes** | Essential weekday transit (`commute_essential`) stays protected inside Essentials, separated from on-demand rides and delivery (`commute_ondemand`). |
| **Exact debt math** | Signed integer minor units (`cents`) and `HALF_UP` rounding across TypeScript, Rust, and Python. Avalanche vs. Snowball comparisons run a 360-month horizon with explicit unsettled balance flags. |
| **Bilingual ES/EN & safe spreadsheets** | Independent Spanish and English UI switching, regional amount parsing (`dot_decimal` / `comma_decimal`), and safe spreadsheet I/O via `read-excel-file` and `write-excel-file`. |

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/pay-cycles-visual-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/readme/pay-cycles-visual-light.svg" />
  <img alt="Visual comparison of Quincenal 24/yr, Bi-weekly 26/yr, and Monthly 12 or 14/yr pay cycles, hybrid commute envelopes, and Avalanche vs Snowball payoff curves" src="docs/assets/readme/pay-cycles-visual-light.svg" width="100%" />
</picture>

<p align="center">
  <img alt="" src="docs/assets/readme/divider.svg" width="100%" />
</p>

## Architecture

FinMentor enforces a strict boundary between **deterministic financial math** and **optional language assistance**. LLMs never perform arithmetic; all payroll, budget, date normalization, deduplication, and debt amortization calculations live in versioned deterministic engines verified against shared golden fixtures ([`docs/finance-spec.md`](docs/finance-spec.md)).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/architecture-flow-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/readme/architecture-flow-light.svg" />
  <img alt="FinMentor decoupled architecture flow from Browser PWA and Local-Only Vault to FastAPI plus Rust PyO3 core, PostgreSQL 16, and optional Hybrid AI Router" src="docs/assets/readme/architecture-flow-light.svg" width="100%" />
</picture>

### Monorepo Map

```text
finmentor/
├── src/                        # React 19 + Tailwind CSS 4 PWA, landing page, views, services, unit tests
│   ├── components/             # Overview, Debt Simulator, Activity Import, Tutor, Privacy Vault, BrandLogo
│   ├── landing/                # Code-split public landing page & walkthrough video player
│   ├── services/               # Deterministic TS engine, i18n, payroll presets, safe Excel I/O, local vault
│   └── index.css               # Ritmo Compartido design tokens (dark & light)
├── server.ts                   # Express BFF (Helmet, CORS, rate limits, Zod validation, /api/mentor proxy)
├── crates/finmentor-core/      # Rust 2021 deterministic core + PyO3 0.27 bindings (rust_decimal, chrono-tz)
├── services/api/               # FastAPI + SQLAlchemy 2.0 (asyncpg) + Alembic + Argon2/JWT refresh rotation
├── database/migrations/        # Versioned PostgreSQL schema migrations (0001 initial, 0002 auth tokens)
├── packages/contracts/         # Shared golden-fixtures.json (schema v1.0.0, 25 parity vectors)
├── e2e/                        # Playwright E2E and axe-core WCAG 2.1 AA specs (desktop + mobile-360)
├── scripts/                    # Launch video, poster, loop, audio, and gallery pipeline
├── public/launch/              # Tracked EN/ES posters, hero loop MP4s, and WebVTT captions
└── docs/                       # Financial spec, audits, guides, and README brand assets
```

<p align="center">
  <img alt="" src="docs/assets/readme/divider.svg" width="100%" />
</p>

## Quick Start

### Prerequisites

- **Web PWA & BFF:** Node.js `>=22.0.0` and `npm`
- **Launch Video Pipeline:** Playwright Chromium + `ffmpeg` (optional, for regenerating masters)
- **Rust Core & API:** Rust toolchain (`stable`, `clippy`, `rustfmt`), Python `>=3.12`, `uv`, and PostgreSQL `16`

### 1. Web PWA & Express BFF

```bash
npm ci
npm run dev
```

Production build and local server:

```bash
npm run build && npm start
```

### 2. Launch Video Pipeline

Generate the full narrated 1080p EN/ES masters, hero loops, posters, captions, and local gallery screenshots:

```bash
node scripts/build-launch-video.mjs --lang all
```

### 3. Rust Core & FastAPI Backend (Optional)

Run Rust checks and verify the PyO3 extension against all 25 golden fixtures:

```bash
cargo fmt --check --manifest-path crates/finmentor-core/Cargo.toml
cargo clippy --manifest-path crates/finmentor-core/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path crates/finmentor-core/Cargo.toml

uv venv --python 3.12 crates/finmentor-core/.venv
uv pip install --python crates/finmentor-core/.venv/bin/python maturin pytest
source crates/finmentor-core/.venv/bin/activate
maturin develop --manifest-path crates/finmentor-core/Cargo.toml
pytest crates/finmentor-core/tests/test_golden_fixtures.py
```

Run FastAPI migrations and tests against PostgreSQL 16 (configure `DATABASE_URL`, `TEST_DATABASE_URL`, and a 32+ char `JWT_SECRET` in your environment):

```bash
cd services/api
uv sync --all-groups
uv run ruff check app tests ../../database/migrations
uv run ruff format --check app tests ../../database/migrations
uv run alembic upgrade head
uv run pytest
```

<p align="center">
  <img alt="" src="docs/assets/readme/divider.svg" width="100%" />
</p>

## Quality & Verification

All four jobs run on every pull request and push to `main` in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

| CI Job | Checks Executed | Current Repo Baseline |
| :--- | :--- | :--- |
| **`web-and-server`** | `tsc --noEmit`, `npm test`, `npm run build`, `dist` size budget (`< 5 MB`), `npm audit --omit=dev --audit-level=high` | **148 / 148** unit tests passing (`19` suites); `dist` at `3.8 MB` |
| **`e2e-web`** | Playwright Chromium E2E + `axe-core` WCAG 2.1 AA accessibility audits across desktop (`1280x800`) and mobile (`360x800`) | **26** test runs (`13` specs x `2` viewports) |
| **`rust-and-python`** | `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`, `maturin develop`, `pytest` golden fixtures | **3** Rust tests + **26** Python checks (`25` shared vectors) |
| **`api-postgres`** | PostgreSQL 16 service, `ruff check`, `ruff format --check`, `alembic upgrade head`, `uv run pytest` | **15** API, auth, CRUD, analytics, backup, and migration tests |

Useful local verification commands:

```bash
npm run lint       # TypeScript strict type-check (tsc --noEmit)
npm test           # Unit tests (src/services/*.test.ts + server.test.ts)
npm run test:e2e   # Playwright desktop + mobile-360 E2E and axe-core checks
```

<p align="center">
  <img alt="" src="docs/assets/readme/divider.svg" width="100%" />
</p>

## Privacy & Educational Disclaimer

- **Local-Only controls are real code paths:** When Local-Only mode is enabled, the client blocks outbound mentor, sync, and analytics requests inside the browser.
- **Honest privacy posture:** FinMentor is an open-source project. It makes no third-party compliance claims or certification badges, and it displays no partner bank logos.
- **Educational simulations only:** Payroll estimates (including the Panama `PA-2025-v1` reference table), budget ratios, debt payoff curves, and investment ladder stages are educational tools, not regulated financial, tax, or investment advice.
- **License:** Distributed under the [MIT License](LICENSE). Copyright (c) 2026 Abraham Moreno.

<p align="center">
  <img alt="" src="docs/assets/readme/divider.svg" width="100%" />
</p>

## Roadmap

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 0** | Stabilization, safe Excel I/O, financial specification v1.0, CI baseline | Shipped |
| **Phase 1** | Shared golden fixtures, Rust `finmentor-core` engine, PyO3 bindings | Shipped |
| **Phase 2** | FastAPI service, Argon2/JWT auth rotation, PostgreSQL 16 migrations, tenant CRUD, backup import | Shipped |
| **Phase 3** | Ritmo Compartido PWA polish, landing page, Playwright + `axe-core` coverage, EN/ES launch video pipeline | Shipped |
| **Phase 4** | Hybrid AI router (opt-in local/cloud narration over anonymized deterministic summaries) | Planned |
| **Phase 5** | Production deployment, public launch, and community feedback loop | Planned |
