<p align="center">
  <strong>English</strong> | <a href="README.es.md">Español</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-en-dark.svg">
  <img alt="FinMentor: Your money, organized around real paydays. No bank passwords. Works offline in English and Spanish." src="docs/assets/readme/hero-en-light.svg" width="100%">
</picture>

<p align="center">
  <a href="https://github.com/abmserrut/finmentor/actions/workflows/ci.yml"><img alt="CI status" src="https://github.com/abmserrut/finmentor/actions/workflows/ci.yml/badge.svg?style=flat-square"></a>
  <img alt="Version 0.1.0" src="https://img.shields.io/badge/version-0.1.0-086C75?style=flat-square">
  <img alt="Offline PWA" src="https://img.shields.io/badge/PWA-offline%20ready-297A4D?style=flat-square">
  <img alt="Zero bank logins" src="https://img.shields.io/badge/privacy-zero%20bank%20logins-18343B?style=flat-square">
</p>

<br>

## Watch FinMentor in action

https://github.com/user-attachments/assets/92663aaf-fa60-4249-a430-81b5d1f0e6c4

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## What you can do with FinMentor

- **Plan around real paydays:** semi-monthly (days 15 and 30), bi-weekly (every 14 days), or monthly (12 or 14 payments per year).
- **Set monthly spending limits:** organize housing, groceries, daily transit, weekend fuel, and savings goals in one clear place.
- **See when debts reach zero:** compare Avalanche (highest interest rate first) and Snowball (smallest balance first) side by side.
- **Import spreadsheets privately:** files are read right inside your browser with account details removed automatically.
- **Keep everything on your device:** Local-Only mode blocks online requests completely. Zero bank passwords required.

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/how-it-works-en-dark.svg">
  <img alt="How FinMentor works: 1. Pick your pay cycle, 2. Set spending limits, 3. Plan debt payoff, 4. Keep data private." src="docs/assets/readme/how-it-works-en-light.svg" width="100%">
</picture>

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## A closer look

### Real pay cycles and monthly spending limits

Track how every paycheck divides across fixed bills, daily commute, occasional fuel, and personal savings goals.

<img src="docs/assets/readme/en/01-pay-cycles.jpg" alt="FinMentor overview showing a real paycheck breakdown, monthly spending limits, and savings goals" width="100%">

<br>

### Debt payoff planner

Compare payoff speed and total interest between Avalanche and Snowball before putting an extra dollar toward any card or loan.

<img src="docs/assets/readme/en/02-debt-simulator.jpg" alt="FinMentor debt payoff planner comparing Avalanche and Snowball strategies side by side" width="100%">

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/pay-cycles-en-dark.svg">
  <img alt="Diagram comparing semi-monthly, bi-weekly, and monthly pay cycles alongside Avalanche and Snowball payoff curves." src="docs/assets/readme/pay-cycles-en-light.svg" width="100%">
</picture>

<br>

### Private vault on your device

Start instantly with sample profiles or your own numbers. Export backups, erase local data in one click, and keep Local-Only mode on anytime.

<img src="docs/assets/readme/en/03-privacy-vault.jpg" alt="FinMentor privacy vault with Local-Only mode, local backup export, and one-click data removal" width="100%">

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## Privacy and honest disclaimers

- **Zero bank logins:** FinMentor never asks for banking credentials, card numbers, or direct bank links.
- **Local-Only by default:** all saved records stay in your browser unless you explicitly choose optional server sync later.
- **Educational simulations only:** FinMentor does not provide regulated financial, tax, legal, or investment advice.

<p align="center"><img src="docs/assets/readme/divider.svg" alt="" width="100%"></p>

## For developers

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/architecture-en-dark.svg">
  <img alt="FinMentor architecture flow: Browser PWA to FastAPI plus Rust PyO3 calculation engine to optional PostgreSQL and AI router." src="docs/assets/readme/architecture-en-light.svg" width="100%">
</picture>

### Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` (new visitors see the public landing page; returning users and installed PWAs open `/app` directly).

### Verification

- `npm run lint` (TypeScript check)
- `npm test` (148 unit tests across 19 suites)
- `npm run build` (Vite + PWA, `dist` under 4 MB, videos excluded from Service Worker precache)
- `npm run test:e2e` (32 Playwright checks on desktop and 360px mobile, WCAG 2.1 AA with axe-core)
- Backend & core CI: Rust (`crates/finmentor-core`), Python golden fixture tests, and FastAPI + PostgreSQL 16 (`services/api`)

### Roadmap

| Phase | Scope | Status |
| :--- | :--- | :--- |
| Phases 0 to 3 | Offline PWA, real pay cycles, debt planner, public landing, bilingual demo videos | Shipped |
| Next | Human photography for profile cards & plain-language copy polish | In progress |
| Phase 4 | Optional hybrid AI coaching router backed by verified core math | Planned |
| Phase 5 | Production deployment on Vercel + Render and public release | Planned |

<p align="center">
  <a href="LICENSE">MIT License</a> · <a href="README.es.md">Leer en Español</a>
</p>
