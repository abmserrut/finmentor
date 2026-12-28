import json
from pathlib import Path

from app.config import Settings
from app.db import normalize_database_url

REPO_ROOT = Path(__file__).resolve().parents[3]
RETIRED_GROQ_MODEL_IDS = ("llama-3.3-70b-versatile", "llama-3.1-8b-instant")


def test_default_groq_model_is_not_retired_and_matches_deploy_configs() -> None:
    default_model = Settings().groq_model
    assert default_model == "openai/gpt-oss-120b"
    assert default_model not in RETIRED_GROQ_MODEL_IDS

    for rel in ("render.yaml", ".env.example"):
        text = (REPO_ROOT / rel).read_text(encoding="utf-8")
        assert default_model in text
        for retired_model in RETIRED_GROQ_MODEL_IDS:
            assert retired_model not in text, f"retired Groq model in {rel}: {retired_model}"


def test_normalize_database_url_converts_render_schemes() -> None:
    assert (
        normalize_database_url("postgres://user:pass@host:5432/finmentor")
        == "postgresql+asyncpg://user:pass@host:5432/finmentor"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host:5432/finmentor")
        == "postgresql+asyncpg://user:pass@host:5432/finmentor"
    )
    assert (
        normalize_database_url("postgresql+asyncpg://user:pass@host:5432/finmentor")
        == "postgresql+asyncpg://user:pass@host:5432/finmentor"
    )


def test_vercel_config_has_strict_security_headers_and_spa_rewrite() -> None:
    cfg = json.loads((REPO_ROOT / "vercel.json").read_text(encoding="utf-8"))
    assert cfg["buildCommand"] == "npm run build:web"
    assert cfg["outputDirectory"] == "dist"
    assert any("index.html" in r["destination"] for r in cfg["rewrites"])

    header_map: dict[str, dict[str, str]] = {}
    for block in cfg["headers"]:
        header_map[block["source"]] = {h["key"]: h["value"] for h in block["headers"]}

    root_headers = header_map["/(.*)"]
    csp = root_headers["Content-Security-Policy"]
    assert "default-src 'self'" in csp
    assert "script-src 'self'" in csp
    assert "unsafe-eval" not in csp
    assert "frame-ancestors 'none'" in csp
    assert root_headers["X-Frame-Options"] == "DENY"
    assert root_headers["X-Content-Type-Options"] == "nosniff"
    assert header_map["/sw.js"]["Cache-Control"] == "public, max-age=0, must-revalidate"


def test_render_blueprint_and_dockerfile_exist_and_stay_safe() -> None:
    render_yaml = (REPO_ROOT / "render.yaml").read_text(encoding="utf-8")
    assert 'postgresMajorVersion: "16"' in render_yaml
    assert "dockerfilePath: ./services/api/Dockerfile" in render_yaml
    assert "healthCheckPath: /api/v1/health" in render_yaml
    assert "generateValue: true" in render_yaml
    assert "sync: false" in render_yaml

    dockerfile = (REPO_ROOT / "services/api/Dockerfile").read_text(encoding="utf-8")
    assert "AS builder" in dockerfile
    assert "AS runtime" in dockerfile
    assert "maturin build --release" in dockerfile
    assert "COPY database/migrations ./database/migrations" in dockerfile
    assert "alembic upgrade head" in dockerfile
    assert "--proxy-headers" in dockerfile
    assert "--forwarded-allow-ips" in dockerfile
    assert "PIP_ROOT_USER_ACTION=ignore" in dockerfile
    assert "FORWARDED_ALLOW_IPS" in render_yaml
    assert "USER app" in dockerfile


def test_phase5_deploy_files_have_no_long_dashes() -> None:
    for rel in (
        "vercel.json",
        "render.yaml",
        "services/api/Dockerfile",
        "docs/DEPLOY_RUNBOOK.md",
        "services/api/app/db.py",
        "services/api/tests/test_deploy_configs.py",
    ):
        text = (REPO_ROOT / rel).read_text(encoding="utf-8")
        assert "\u2013" not in text, f"en-dash found in {rel}"
        assert "\u2014" not in text, f"em-dash found in {rel}"


def test_alembic_env_normalizes_database_url() -> None:
    root = Path(__file__).resolve().parents[3]
    env_src = (root / "database" / "migrations" / "env.py").read_text(encoding="utf-8")
    assert "from app.db import normalize_database_url" in env_src
    assert "return normalize_database_url(value)" in env_src
