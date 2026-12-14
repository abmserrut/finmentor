from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest
from sqlalchemy.engine import URL, make_url

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
API_DIRECTORY = Path(__file__).resolve().parents[1]
ALEMBIC_CONFIG = Path(__file__).resolve().parents[1] / "alembic.ini"


def _read_test_database_url() -> str:
    value = os.environ.get("TEST_DATABASE_URL")
    if value:
        return value

    env_path = REPOSITORY_ROOT / ".env"
    if env_path.is_file():
        with env_path.open(encoding="utf-8") as env_file:
            for line in env_file:
                candidate = line.strip()
                if candidate.startswith("export "):
                    candidate = candidate[7:].lstrip()
                key, separator, raw_value = candidate.partition("=")
                if separator and key.strip() == "TEST_DATABASE_URL":
                    value = raw_value.strip().strip("\"'")
                    if value:
                        return value

    pytest.fail("Set TEST_DATABASE_URL to a dedicated finmentor_test database.")


def _validated_database_url() -> URL:
    try:
        url = make_url(_read_test_database_url())
    except (ValueError, TypeError):
        pytest.fail("TEST_DATABASE_URL is invalid.")
    if url.database != "finmentor_test":
        pytest.fail("Tests require a database named finmentor_test.")
    if url.drivername in {"postgres", "postgresql", "postgresql+psycopg"}:
        url = url.set(drivername="postgresql+asyncpg")
    if url.drivername != "postgresql+asyncpg":
        pytest.fail("TEST_DATABASE_URL must use PostgreSQL with asyncpg.")
    return url


def run_alembic(database_url: str, *arguments: str) -> None:
    environment = os.environ.copy()
    environment["DATABASE_URL"] = database_url
    subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            str(ALEMBIC_CONFIG),
            *arguments,
        ],
        cwd=API_DIRECTORY,
        env=environment,
        check=True,
    )


@pytest.fixture(scope="session")
def test_database_url() -> str:
    return _validated_database_url().render_as_string(hide_password=False)


@pytest.fixture(scope="session")
def migrated_database(test_database_url: str) -> str:
    run_alembic(test_database_url, "downgrade", "base")
    run_alembic(test_database_url, "upgrade", "head")
    return test_database_url
