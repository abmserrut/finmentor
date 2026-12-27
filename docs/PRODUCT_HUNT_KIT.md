# FinMentor Product Hunt Launch Kit

Copy-ready launch assets aligned with FinMentor's real capabilities and brand identity. No fake metrics, bank logos, or invented security certifications.

## 1. Core Positioning

- **Product Name:** FinMentor
- **Primary Tagline (max 60 chars):** Bank-free personal finance that runs privately on your device
- **Alternative Tagline A:** Private money clarity for real pay cycles. Zero bank logins.
- **Alternative Tagline B:** Deterministic budgets, debt plans, and offline coaching.
- **Short Description (max 260 chars):**
  FinMentor is a privacy-first, bilingual (ES/EN) personal and freelance finance PWA. Plan semi-monthly, bi-weekly, or monthly paychecks, compare debt payoff strategies, track hybrid commutes, and import spreadsheets locally with zero bank logins.
- **Categories / Topics:** Personal Finance, Privacy, Productivity, Open Source, PWA

## 2. Launch Description

Most budgeting apps ask for your bank password first and hide the math behind black-box charts. FinMentor takes the opposite path:

- **Zero bank logins:** Keep full control of your data. Start instantly with 6 realistic profiles or build your own workspace.
- **Real pay cycles across 10 countries:** Semi-monthly (15th & 30th), bi-weekly (26 pays/yr), monthly (12 or 14 payments), independent ES/EN language, and regional currency/number parsing.
- **Deterministic math first:** Budget buckets, payroll estimates, hybrid commute costs (daily transit plus weekend fuel), and Avalanche vs. Snowball debt payoff run on exact, tested calculations. The optional Tutor never invents arithmetic.
- **Strict Local-Only toggle:** Turn on Local-Only mode for zero online coaching requests. Statement parsing strips account numbers and discards the original file right away. Local snapshots, notes, and attachments stay on your device.
- **Installable offline PWA:** Fast code-split web app that works offline and adapts cleanly from desktop to 360px mobile.

*Educational simulations only. FinMentor is not regulated financial, tax, or investment advice.*

## 3. Maker Comment (First Comment Draft)

Hey Product Hunt! I am Abraham, building FinMentor from Panama.

I built FinMentor because standard finance tools rarely fit how people actually get paid across Latin America, the US, and Europe (semi-monthly 15/30 cycles, 13th/14th month payments, fluctuating weekend fuel on top of daily Metro/Bus recharges) and almost every tool demands bank credentials before showing value.

What is live today:
- Bank-free local workspace with instant sample profiles (Ana, Carlos, Morales Family, Sofia, Roberto, and Mateo starting from zero income).
- Strict Local-Only mode (verified by automated zero-network E2E tests).
- Ephemeral CSV/XLSX import with column mapping preview, formula escaping, and PII redaction.
- Linked debt payments with Avalanche vs. Snowball payoff comparisons and explicit 360-month unpaid balance warnings.
- Contextual Tutor with offline deterministic guides and an IndexedDB notes library (search, pin, export to Markdown).
- Full WCAG 2.1 AA accessibility checks via axe-core and 360px mobile verification in CI.

Next up: continued public landing polish and opt-in hybrid AI routing with strict Local-Only isolation.

I would love honest feedback on two things:
1. Does your pay cycle or local spreadsheet format work smoothly right out of the box?
2. Which country preset or scenario would make this more useful for your daily routine?

Thanks for checking it out!

## 4. English Launch Video Script (~65 seconds, 1920x1080, 30fps)

Target outputs for PR #22 (`ffmpeg 6.1.1` + Playwright):
- `launch/finmentor-ph-16x9.mp4` (narrated English launch video)
- `launch/finmentor-hero-loop.mp4` (muted lightweight landing showcase loop, ~25-30s)
- `launch/finmentor-captions-en.srt` (synced English subtitles)
- `launch/finmentor-poster.png` (thumbnail frame)

| Scene | Time | Visual (Playwright capture / HTML-SVG card) | Narration (English) |
|---|---|---|---|
| 1. Hook | 0:00 - 0:07 | Dark `#102328` canvas, animated FinMentor bridge mark + `--fm-grad-perimeter` glow. Headline: "Your money. Zero bank logins." | "Most money apps ask for your bank password before you even see a budget. FinMentor doesn't." |
| 2. Launcher | 0:07 - 0:15 | Live launcher capture highlighting `Set up with the Tutor` and scrolling gently over Ana, Carlos, Sofia, Roberto, Mateo cards. | "Open FinMentor and start privately on your device. Explore six realistic profiles across Panama, Latin America, the US, and Europe in one click." |
| 3. Overview & Cycles | 0:15 - 0:26 | Live Overview dashboard (`#102328` dark mode): highlight pay-cycle selector, Category envelopes, Savings goals, and Hybrid Commute bucket. | "Plan the way you actually get paid: semi-monthly, bi-weekly, or twelve to fourteen monthly payments. Track category envelopes, savings goals, and daily transit plus weekend fuel." |
| 4. Import & Debt | 0:26 - 0:38 | Activity & import mapping preview card (account numbers redacted) transitioning to Simulator & debt Avalanche vs. Snowball comparison. | "Bring your own spreadsheet without sharing account details. Files are parsed locally and discarded right away. Then compare Avalanche and Snowball payoff plans with exact math." |
| 5. Tutor & Privacy | 0:38 - 0:51 | Tutor drawer opening with contextual prompts (no auto-send), quick cut to Privacy & your data showing Local-Only toggle and zero-bank controls. | "Ask the contextual Tutor in plain English or Spanish. It explains concepts without ever calculating your money behind the scenes. Flip on Local-Only mode and zero requests leave your device." |
| 6. CTA Outro | 0:51 - 1:05 | Clean FinMentor outro card with bridge mark, key real facts (`0 bank logins`, `Local-Only toggle`, `ES / EN`, `Offline PWA`), live URL (`finmentor-three.vercel.app`), and educational disclaimer. | "FinMentor. Clear, private, bank-free personal finance that fits real life. Try it free today." |

## 5. Product Hunt Gallery Slides (1270x760 recommended)

1. **Hero Slide:** Bridge mark + "Bank-free personal finance. Private on your device." + live dark launcher preview.
2. **Real Pay Cycles:** Overview dashboard highlighting `Semi-monthly / Bi-weekly / 12-14 payments`, envelopes, and savings goals.
3. **Debt X-Ray:** Simulator comparing Avalanche vs. Snowball with clear interest savings and 360-month warning.
4. **Private Imports:** Ephemeral CSV/XLSX mapping preview showing PII redaction and safe local parsing.
5. **Contextual Tutor & Notes:** Tutor drawer + floating Notes Library modal with accent-insensitive search, pin, and Markdown export.
6. **Built for Trust:** Privacy & your data screen highlighting Local-Only toggle, local snapshots, and educational disclaimer (zero fake badges).

## 6. Social Launch Posts (Copy-Ready)

### X / Twitter Thread Opener
> I just launched FinMentor on Product Hunt: a bank-free, privacy-first personal finance PWA built for real pay cycles (15/30, bi-weekly, 12-14 payments/yr).
>
> Zero bank logins. Strict Local-Only mode. Exact deterministic math. Bilingual ES/EN.
>
> Try a realistic profile in one click (no signup): https://finmentor-three.vercel.app

### LinkedIn Post
> Most personal finance tools optimize for connecting bank APIs first and clarity second.
>
> Today I am launching FinMentor on Product Hunt: a privacy-first, bank-free personal and freelance finance PWA designed around real pay cycles across Panama, Latin America, the US, and Europe.
>
> What makes it different:
> - Zero bank logins and a strict Local-Only mode.
> - Deterministic budgeting, payroll estimates, hybrid commute planning, and debt payoff comparisons (verified across TypeScript, Rust, and Python golden vectors).
> - Ephemeral spreadsheet imports that strip account numbers and discard the original file.
> - Full bilingual ES/EN support, offline PWA caching, and automated WCAG 2.1 AA accessibility checks.
>
> Educational simulations only, built to help everyday people make clearer money decisions. Feedback welcome: https://finmentor-three.vercel.app

## 7. Pre-Launch Checklist

- [x] Confirm live public URL (`https://finmentor-three.vercel.app`), OpenGraph preview image (`public/og-image.png`, `1200x630`), and favicon.
- [x] Fix live screenshot polish items before final capture: Sofia's Tutor prompt payment frequency (`12` vs `26`) and persona subtitle localization in English mode (PR #38).
- [x] Record / synthesize `launch/finmentor-ph-16x9.mp4` + `launch/finmentor-hero-loop.mp4` + `.srt` captions (PR #22).
- [x] Confirm legal/educational disclaimers are visible on landing, video outro, and app footer.
- [ ] Verify all 6 final gallery screenshots at `1270x760` (crisp, zero truncated text, dark & light variety).
- [ ] Complete PostgreSQL `pg_dump` / `pg_restore` backup drill.
- [ ] Run final `lint`, `test`, `build`, `e2e-web`, and `api-postgres` CI checks on the release commit and obtain legal review sign-off.
