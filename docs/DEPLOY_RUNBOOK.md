# FinMentor Deploy & Launch Runbook (Phase 5)

This guide covers deploying FinMentor to **Render** (FastAPI + Rust `finmentor-core` wheel + PostgreSQL 16) and **Vercel** (static PWA + unified landing at `/`), running a real backup/restore drill, and completing pre-launch checks.

## 1. Backend on Render (`render.yaml` + `services/api/Dockerfile`)

1. Sign in to Render and choose **New -> Blueprint**.
2. Connect `abmserrut/finmentor` and select `render.yaml` at the repository root.
3. Render creates:
   - `finmentor-db`: Managed PostgreSQL 16 database.
   - `finmentor-api`: Docker web service compiling `crates/finmentor-core` via `maturin` in a multi-stage build and running `alembic upgrade head && uvicorn app.main:app --proxy-headers --forwarded-allow-ips` on startup.
   - Proxy headers (`F-16`): `services/api/Dockerfile` defaults `FORWARDED_ALLOW_IPS` to `127.0.0.1` for safety; `render.yaml` sets `FORWARDED_ALLOW_IPS: "*"` per Render FastAPI proxy guidance so anonymous Tutor rate limiting keys off forwarded client IPs. If migrating to a custom reverse proxy with a fixed CIDR, narrow `FORWARDED_ALLOW_IPS` to that CIDR.
4. Set required environment values in the Render dashboard (never commit real secrets):
   - `CORS_ORIGINS`: exact production Vercel origin(s), e.g. `https://finmentor.vercel.app` (no wildcards).
   - `TUTOR_CLOUD_PROVIDER`: `none` (offline RAG only), `gemini`, or `groq`.
   - `GEMINI_API_KEY` or `GROQ_API_KEY`: server-side key only if enabling cloud Tutor mode.
5. Verify health after first deploy:

```bash
curl -fsS https://<your-render-service>.onrender.com/api/v1/health
curl -fsS https://<your-render-service>.onrender.com/api/v1/ready
curl -fsS https://<your-render-service>.onrender.com/api/v1/tutor/status
```

Expected: `rust_core: true`, no secrets exposed in `/api/v1/tutor/status`.

## 2. Frontend PWA & Landing on Vercel (`vercel.json`)

1. Import `abmserrut/finmentor` into Vercel.
2. Vercel automatically detects `vercel.json`:
   - Build command: `npm run build:web`
   - Output directory: `dist`
   - Strict CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
   - `/sw.js` served with `max-age=0, must-revalidate`; `/assets/*` cached immutably for 1 year.
3. Once your production Render URL is live, tighten `connect-src` in `vercel.json` from `'self' https:` to `'self' https://<your-render-service>.onrender.com`.
4. Confirm on the deployed URL:
   - `/` loads the landing page for first-time visitors and `/app` loads the workspace directly.
   - Opening the app offline (after first load) works with zero errors.
   - DevTools console shows zero CSP violations.

## 3. Live Tutor Evaluation Gate

Run the live evaluation harness against your staging/production API URL before opening cloud AI to testers:

```bash
cd services/api
uv run python ../../evals/run_evals.py --mode api --url https://<your-render-service>.onrender.com
```

Verify 100% PII redaction, 100% `localOnly` blocking, and safe refusal on injection/advice prompts.

## 4. PostgreSQL Backup & Restore Drill

Practice restoring a real backup into a disposable database before public launch:

```bash
# 1. Export compressed custom-format dump (use internal/external connection string from Render env)
pg_dump --format=custom --no-owner --no-privileges "$PROD_DATABASE_URL" > /tmp/finmentor-backup.dump

# 2. Restore into a separate temporary database (never overwrite production!)
pg_restore --no-owner --no-privileges --dbname="$DRILL_DATABASE_URL" /tmp/finmentor-backup.dump

# 3. Verify schema version and row counts match
psql "$DRILL_DATABASE_URL" -c "SELECT version_num FROM alembic_version;"
psql "$DRILL_DATABASE_URL" -c "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1;"

# 4. Delete temporary dump immediately after verification
rm -f /tmp/finmentor-backup.dump
```

## 5. Pre-Launch Checklist (Phase 5.3)

- Legal & privacy review for Panama **Ley 81 de Proteccion de Datos Personales**, Terms of Use, Privacy Policy, and educational-only disclaimers.
- Verify no fake certifications, no bank logos, and working Local-Only enforcement.
- Backup/restore drill verified on `2026-12-28` UTC (`2026-12-27` UTC-5) using an isolated local PostgreSQL `16.16` cluster (`alembic upgrade head` to `0002_auth_tenant_fk`, `pg_dump --format=custom`, `pg_restore` into a clean drill DB; all 9 tables matched: `accounts`, `alembic_version`, `audit_logs`, `budgets`, `debts`, `profiles`, `refresh_tokens`, `transactions`, `users`; dump deleted immediately). Repeat once against a live Render snapshot before commercial launch.
- Staged rollout:
  1. **Private Alpha** (5 to 10 trusted testers on real mobile devices).
  2. **Open Beta** (monitor error rates, Tutor 429 rate limits, latency, and feedback).
  3. **Public Launch** (Product Hunt kit at `docs/PRODUCT_HUNT_KIT.md`).
