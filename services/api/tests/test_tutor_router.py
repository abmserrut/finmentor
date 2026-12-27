from __future__ import annotations

import hashlib
import json
import logging
import uuid
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import finmentor_core
import httpx
import pytest
import pytest_asyncio
from pydantic import SecretStr
from sqlalchemy import select

from app.config import Settings
from app.main import create_app
from app.models import AuditLog
from app.tutor import tools as tutor_tools
from app.tutor.rate_limit import SlidingWindowRateLimiter, rate_limit_key

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
FIXTURES = json.loads(
    (REPOSITORY_ROOT / "packages/contracts/golden-fixtures.json").read_text(encoding="utf-8")
)["suites"]
PAYROLL_FIXTURE = FIXTURES["flatRatePayroll"][0]
TOOL_NAMES = {"compute_payroll", "compute_budget_summary", "simulate_debt_payoff"}
TEST_GEMINI_KEY = "test-gemini-key-value"
TEST_GROQ_KEY = "test-groq-key-value"


@pytest_asyncio.fixture
async def tutor_app_factory(migrated_database: str) -> AsyncIterator[Callable[..., Any]]:
    apps: list[Any] = []

    async def factory(
        overrides: dict[str, Any] | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> Any:
        settings_values: dict[str, Any] = {
            "database_url": SecretStr(migrated_database),
            "jwt_secret": SecretStr("test-only-secret-with-at-least-32-chars"),
        }
        if overrides:
            settings_values.update(overrides)
        app = create_app(Settings(**settings_values))
        if transport is not None:
            app.state.tutor_http_transport = transport
        apps.append(app)
        return app

    yield factory
    for app in apps:
        await app.state.engine.dispose()


@asynccontextmanager
async def tutor_client(
    factory: Callable[..., Any],
    *,
    overrides: dict[str, Any] | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> AsyncIterator[tuple[httpx.AsyncClient, Any]]:
    app = await factory(overrides=overrides, transport=transport)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://test",
    ) as client:
        yield client, app


async def register_user(client: httpx.AsyncClient) -> tuple[dict[str, str], str, str]:
    email = f"{uuid.uuid4().hex}@example.test"
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "valid-password-123"},
    )
    assert response.status_code == 201, response.text
    payload = response.json()
    headers = {"Authorization": f"Bearer {payload['access_token']}"}
    return headers, payload["user"]["id"], email


def expected_payroll_output() -> dict[str, Any]:
    raw = finmentor_core.compute_payroll(
        json.dumps(PAYROLL_FIXTURE["input"], separators=(",", ":"))
    )
    result = json.loads(raw)
    assert isinstance(result, dict)
    return result


@pytest.mark.asyncio
async def test_status_returns_safe_capabilities_without_secrets(
    tutor_app_factory: Callable[..., Any],
) -> None:
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
    ) as (client, _app):
        response = await client.get("/api/v1/tutor/status")
    assert response.status_code == 200
    payload = response.json()
    assert payload["mode"] == "auto"
    assert payload["cloudProviderConfigured"] is True
    assert payload["cloudProvider"] == "gemini"
    assert payload["ollamaModelConfigured"] is True
    assert payload["ollamaModel"] == "qwen2.5-coder:3b"
    assert payload["rateLimitPerMinute"] == 12
    assert payload["rateLimitPerDay"] == 60
    assert set(payload["tools"]) == TOOL_NAMES
    assert payload["knowledgeEntries"] >= 12
    assert "geminiApiKey" not in payload
    assert "groqApiKey" not in payload
    assert TEST_GEMINI_KEY not in response.text


@pytest.mark.asyncio
async def test_anonymous_ask_works_without_login(
    tutor_app_factory: Callable[..., Any],
) -> None:
    async with tutor_client(tutor_app_factory) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Que es el decimo tercer mes en Panama?",
                "lang": "es",
                "region": "PA",
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "offline_rag"
    assert payload["localOnlyEnforced"] is True
    assert payload["redactedCount"] == 0
    assert payload["citations"]
    assert payload["toolResults"] == []
    assert payload["disclaimer"]
    assert "Orientacion educativa" in payload["disclaimer"]
    assert payload["answer"]
    assert payload["latencyMs"] >= 0


@pytest.mark.asyncio
async def test_local_only_blocks_cloud_provider_calls(
    tutor_app_factory: Callable[..., Any],
) -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "should not be used"}]}}]},
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Explain debt payoff methods",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": True,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "offline_rag"
    assert payload["localOnlyEnforced"] is True
    assert calls == []


@pytest.mark.asyncio
async def test_authenticated_profile_local_only_overrides_request(
    tutor_app_factory: Callable[..., Any],
) -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "cloud answer"}]}}]},
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        headers, _user_id, _email = await register_user(client)
        response = await client.post(
            "/api/v1/tutor/ask",
            headers=headers,
            json={
                "question": "Explain debt payoff methods",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": False,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "offline_rag"
    assert payload["localOnlyEnforced"] is True
    assert calls == []


@pytest.mark.asyncio
async def test_pii_is_redacted_before_provider_prompt(
    tutor_app_factory: Callable[..., Any],
) -> None:
    captured_bodies: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured_bodies.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "message": {"role": "assistant", "content": "Respuesta segura"},
                "done": True,
            },
        )

    card = "4111-1111-1111-1111"
    cedula = "8-123-4567"
    email = "ana@example.com"
    question = (
        f"Mi tarjeta es {card}, mi cedula es {cedula} y mi correo {email}. "
        "Que significa presupuesto?"
    )
    transport = httpx.MockTransport(handler)
    async with tutor_client(tutor_app_factory, transport=transport) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": question,
                "lang": "es",
                "region": "PA",
                "localOnly": True,
                "useLocalLlm": True,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "ollama"
    assert payload["answer"] == "Respuesta segura"
    assert payload["redactedCount"] == 3
    assert len(captured_bodies) == 1
    first_request = captured_bodies[0]
    assert first_request["options"]["temperature"] <= 0.2
    sent = json.dumps(first_request, ensure_ascii=False)
    for placeholder in ("[CARD]", "[ID]", "[EMAIL]"):
        assert placeholder in sent
    for raw_value in (card, "4111111111111111", cedula, email):
        assert raw_value not in sent


@pytest.mark.asyncio
@pytest.mark.parametrize("failure_mode", ["timeout", "http_500"])
async def test_cloud_failures_fall_back_to_offline_rag(
    tutor_app_factory: Callable[..., Any],
    failure_mode: str,
) -> None:
    calls = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        if failure_mode == "timeout":
            raise httpx.ReadTimeout("simulated timeout", request=request)
        return httpx.Response(500, json={"error": {"message": "provider failed"}})

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Explain debt avalanche and snowball",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": False,
                "useLocalLlm": False,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert calls == 1
    assert payload["source"] == "offline_rag"
    assert payload["localOnlyEnforced"] is False
    assert payload["warningFlag"]
    assert payload["disclaimer"]
    assert payload["answer"]
    assert TEST_GEMINI_KEY not in response.text


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("status_code", "reason"),
    [
        (401, "unauthorized"),
        (404, "model not found"),
        (429, "rate limited"),
    ],
)
async def test_provider_failure_logs_safe_status_and_reason_without_secrets(
    tutor_app_factory: Callable[..., Any],
    caplog: pytest.LogCaptureFixture,
    status_code: int,
    reason: str,
) -> None:
    question = "Explain savings goals with private-marker-123"
    upstream_secret = "upstream-response-secret"

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            status_code,
            json={"error": {"message": upstream_secret}},
        )

    transport = httpx.MockTransport(handler)
    caplog.set_level(logging.WARNING, logger="app.tutor.orchestrator")
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "groq",
            "groq_api_key": TEST_GROQ_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": question,
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": False,
                "useLocalLlm": False,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "offline_rag"
    assert payload["warningFlag"] == "provider_fallback_offline"

    logs = "\n".join(record.getMessage() for record in caplog.records)
    expected = (
        f"Tutor groq cloud provider unavailable "
        f"(ProviderError: Groq returned HTTP {status_code} ({reason}))"
    )
    assert expected in logs
    for forbidden in (TEST_GROQ_KEY, question, upstream_secret, "Bearer", "Authorization"):
        assert forbidden not in logs


@pytest.mark.asyncio
async def test_ollama_tool_roundtrip_executes_payroll_and_returns_exact_output(
    tutor_app_factory: Callable[..., Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    expected_output = expected_payroll_output()
    captured_requests: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        payload = json.loads(request.content)
        captured_requests.append(payload)
        if len(captured_requests) == 1:
            return httpx.Response(
                200,
                json={
                    "message": {
                        "role": "assistant",
                        "content": "",
                        "tool_calls": [
                            {
                                "function": {
                                    "name": "compute_payroll",
                                    "arguments": PAYROLL_FIXTURE["input"],
                                }
                            }
                        ],
                    },
                    "done": True,
                },
            )
        return httpx.Response(
            200,
            json={
                "message": {
                    "role": "assistant",
                    "content": "Tu resultado exacto esta listo.",
                },
                "done": True,
            },
        )

    original_execute = tutor_tools.execute_tool
    executed_calls: list[tuple[str, dict[str, Any]]] = []

    def spy_execute(name: str, arguments: dict[str, Any]) -> Any:
        executed_calls.append((name, arguments))
        return original_execute(name, arguments)

    monkeypatch.setattr(tutor_tools, "execute_tool", spy_execute)
    transport = httpx.MockTransport(handler)
    async with tutor_client(tutor_app_factory, transport=transport) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Explain payroll deductions in Panama",
                "lang": "en",
                "region": "PA",
                "localOnly": True,
                "useLocalLlm": True,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "ollama"
    assert payload["answer"] == "Tu resultado exacto esta listo."
    assert len(captured_requests) == 2
    first_request = captured_requests[0]
    assert {definition["function"]["name"] for definition in first_request["tools"]} == TOOL_NAMES
    assert first_request["keep_alive"] == "2m"
    assert first_request["stream"] is False
    assert first_request["options"]["temperature"] <= 0.2

    second_request = captured_requests[1]
    assert "tools" not in second_request
    tool_messages = [
        message for message in second_request["messages"] if message.get("role") == "tool"
    ]
    assert len(tool_messages) == 1
    assert tool_messages[0]["tool_name"] == "compute_payroll"
    assert json.loads(tool_messages[0]["content"]) == expected_output

    assert [call[0] for call in executed_calls] == ["compute_payroll"]
    assert len(payload["toolResults"]) == 1
    tool_result = payload["toolResults"][0]
    assert tool_result["name"] == "compute_payroll"
    assert tool_result["ok"] is True
    assert tool_result["output"] == expected_output
    assert payload["citations"]
    for citation in payload["citations"]:
        assert {
            "id",
            "title",
            "version",
            "effectiveDate",
            "sourceTitle",
            "score",
        } <= set(citation)


@pytest.mark.asyncio
async def test_gemini_adapter_sends_low_temperature_and_tools(
    tutor_app_factory: Callable[..., Any],
) -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["headers"] = dict(request.headers)
        captured["body"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Gemini grounded answer"}]}}]},
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Explain budget categories",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": False,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "gemini"
    assert payload["answer"] == "Gemini grounded answer"
    body = captured["body"]
    assert body["generationConfig"]["temperature"] <= 0.2
    declarations = body["tools"][0]["functionDeclarations"]
    assert {item["name"] for item in declarations} == TOOL_NAMES
    assert "systemInstruction" in body
    assert captured["headers"]["x-goog-api-key"] == TEST_GEMINI_KEY
    assert "gemini-2.5-flash" in captured["url"]
    assert TEST_GEMINI_KEY not in response.text


@pytest.mark.asyncio
async def test_groq_adapter_sends_low_temperature_and_tools(
    tutor_app_factory: Callable[..., Any],
) -> None:
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["headers"] = dict(request.headers)
        captured["body"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": "Groq grounded answer",
                        }
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "groq",
            "groq_api_key": TEST_GROQ_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Explain savings goals",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": False,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "groq"
    assert payload["answer"] == "Groq grounded answer"
    body = captured["body"]
    assert body["temperature"] <= 0.2
    assert {definition["function"]["name"] for definition in body["tools"]} == TOOL_NAMES
    assert captured["headers"]["authorization"] == f"Bearer {TEST_GROQ_KEY}"
    assert captured["url"].endswith("/openai/v1/chat/completions")
    assert TEST_GROQ_KEY not in response.text


@pytest.mark.asyncio
async def test_rate_limit_returns_429_with_retry_after(
    tutor_app_factory: Callable[..., Any],
) -> None:
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_rate_limit_per_minute": 2,
            "tutor_rate_limit_per_day": 10,
        },
    ) as (client, _app):
        statuses: list[int] = []
        retry_after: str | None = None
        for _ in range(3):
            response = await client.post(
                "/api/v1/tutor/ask",
                json={
                    "question": "What is a budget?",
                    "lang": "en",
                    "region": "GLOBAL",
                    "localOnly": True,
                },
            )
            statuses.append(response.status_code)
            if response.status_code == 429:
                retry_after = response.headers.get("retry-after")
    assert statuses == [200, 200, 429]
    assert retry_after is not None
    assert int(retry_after) >= 1


@pytest.mark.asyncio
async def test_rate_limit_hashes_ip_and_slides_window() -> None:
    key = rate_limit_key(None, "203.0.113.7")
    expected_hash = hashlib.sha256(b"203.0.113.7").hexdigest()
    assert key == f"ip:{expected_hash}"
    assert "203.0.113.7" not in key

    now = 1000.0
    limiter = SlidingWindowRateLimiter(1, 10, clock=lambda: now)
    first = await limiter.check(key)
    assert first.allowed is True
    second = await limiter.check(key)
    assert second.allowed is False
    assert second.retry_after_seconds >= 1
    now = 1061.0
    third = await limiter.check(key)
    assert third.allowed is True


@pytest.mark.asyncio
async def test_authenticated_audit_log_metadata_contains_no_pii(
    tutor_app_factory: Callable[..., Any],
) -> None:
    async with tutor_client(tutor_app_factory) as (client, app):
        headers, user_id, email = await register_user(client)
        card = "4111-1111-1111-1111"
        cedula = "8-123-4567"
        question = (
            f"Mi tarjeta es {card}, mi cedula es {cedula} y mi correo {email}. "
            "Que es un presupuesto?"
        )
        response = await client.post(
            "/api/v1/tutor/ask",
            headers=headers,
            json={
                "question": question,
                "lang": "es",
                "region": "PA",
                "localOnly": True,
            },
        )
        assert response.status_code == 200, response.text
        payload = response.json()
        assert payload["redactedCount"] == 3

        async with app.state.session_factory() as session:
            row = await session.scalar(
                select(AuditLog)
                .where(
                    AuditLog.tenant_id == uuid.UUID(user_id),
                    AuditLog.event_type == "tutor.ask",
                )
                .order_by(AuditLog.created_at.desc())
                .limit(1)
            )

    assert row is not None
    assert row.resource_type == "tutor"
    metadata = row.metadata_json
    serialized = json.dumps(metadata, ensure_ascii=False)
    for forbidden in (question, email, card, cedula, payload["answer"]):
        assert forbidden not in serialized
    assert "question" not in metadata
    assert "answer" not in metadata
    assert metadata["source"] == payload["source"]
    assert metadata["redacted_count"] == payload["redactedCount"]
    assert metadata["local_only_enforced"] is True
    assert metadata["profile_local_only"] is True
    assert metadata["tool_names"] == []


@pytest.mark.asyncio
async def test_explicit_tool_request_runs_offline_with_exact_output(
    tutor_app_factory: Callable[..., Any],
) -> None:
    expected_output = expected_payroll_output()
    async with tutor_client(tutor_app_factory) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Calculate payroll",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": True,
                "toolRequest": {
                    "name": "compute_payroll",
                    "arguments": PAYROLL_FIXTURE["input"],
                },
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "offline_rag"
    assert payload["toolResults"][0]["name"] == "compute_payroll"
    assert payload["toolResults"][0]["ok"] is True
    assert payload["toolResults"][0]["output"] == expected_output
    serialized = json.dumps(expected_output, ensure_ascii=False, separators=(",", ":"))
    assert serialized in payload["answer"]
    assert payload["citations"]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("question", "lang", "expected_fragment"),
    [
        ("hola", "es", "Hola"),
        ("buenas", "es", "Hola"),
        ("gracias", "es", "Con gusto"),
        ("hi", "en", "Hi!"),
        ("hello", "en", "Hi!"),
        ("thanks", "en", "welcome"),
    ],
)
async def test_greetings_and_thanks_skip_rag_citations_and_provider(
    tutor_app_factory: Callable[..., Any],
    question: str,
    lang: str,
    expected_fragment: str,
) -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "should not be used"}]}}]},
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": question,
                "lang": lang,
                "region": "PA" if lang == "es" else "GLOBAL",
                "localOnly": False,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert calls == []
    assert payload["source"] == "offline_rag"
    assert payload["citations"] == []
    assert payload["toolResults"] == []
    assert payload["warningFlag"] is None
    assert expected_fragment in payload["answer"]
    assert "Fuentes:" not in payload["answer"]
    assert "Sources:" not in payload["answer"]
    assert "No se ejecuto" not in payload["answer"]
    assert "No calculation tool" not in payload["answer"]


@pytest.mark.asyncio
async def test_offline_answer_body_is_clean_and_citations_are_structured(
    tutor_app_factory: Callable[..., Any],
) -> None:
    async with tutor_client(tutor_app_factory) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Que es el decimo tercer mes en Panama?",
                "lang": "es",
                "region": "PA",
                "localOnly": True,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "offline_rag"
    assert payload["citations"]
    assert payload["citations"][0]["title"]
    assert payload["citations"][0]["version"]
    assert payload["citations"][0]["effectiveDate"]
    answer = payload["answer"]
    assert answer
    for noisy in (
        "Orientacion educativa",
        "No se ejecuto ninguna herramienta",
        "Fuentes:",
        "Sources:",
        "| version",
        "| effective",
    ):
        assert noisy not in answer


@pytest.mark.asyncio
async def test_provider_answer_boilerplate_is_cleaned_before_response(
    tutor_app_factory: Callable[..., Any],
) -> None:
    noisy_answer = (
        "Revisa el costo total antes de firmar.\n\n"
        "No se ejecuto ninguna herramienta de calculo para esta solicitud.\n\n"
        "Fuentes:\n"
        "- Guia de nomina | version 1.0.0 | effective 2026-12-13\n\n"
        "Orientacion educativa solamente. Esto no es asesoria legal."
    )

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": noisy_answer}]}}]},
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Que es el decimo tercer mes en Panama?",
                "lang": "es",
                "region": "PA",
                "localOnly": False,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "gemini"
    assert payload["answer"] == "Revisa el costo total antes de firmar."
    assert payload["citations"]
    assert payload["disclaimer"]


@pytest.mark.asyncio
async def test_history_rejects_more_than_ten_turns_and_invalid_shapes(
    tutor_app_factory: Callable[..., Any],
) -> None:
    base = {
        "question": "Explain emergency savings",
        "lang": "en",
        "region": "GLOBAL",
        "localOnly": True,
    }
    invalid_histories: list[Any] = [
        [{"role": "user", "content": "turn"}] * 11,
        [{"role": "system", "content": "not allowed"}],
        [{"role": "user", "content": "   "}],
        [{"role": "user", "content": "hello", "extra": "forbidden"}],
        [{"role": "assistant", "content": 123}],
    ]
    async with tutor_client(tutor_app_factory) as (client, _app):
        for history in invalid_histories:
            response = await client.post(
                "/api/v1/tutor/ask",
                json={**base, "history": history},
            )
            assert response.status_code == 422, (history, response.text)


@pytest.mark.asyncio
async def test_ollama_history_is_redacted_capped_and_sent_in_order(
    tutor_app_factory: Callable[..., Any],
) -> None:
    captured: list[dict[str, Any]] = []
    long_assistant_text = "Detalle practico " * 220

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "message": {"role": "assistant", "content": "Respuesta con memoria"},
                "done": True,
            },
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(tutor_app_factory, transport=transport) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Dame la respuesta en texto simple",
                "lang": "es",
                "region": "GLOBAL",
                "localOnly": True,
                "useLocalLlm": True,
                "history": [
                    {"role": "user", "content": "Mi correo es ana@example.com"},
                    {"role": "assistant", "content": long_assistant_text},
                    {"role": "user", "content": "Mi tarjeta es 4111-1111-1111-1111"},
                ],
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "ollama"
    assert payload["answer"] == "Respuesta con memoria"
    assert payload["redactedCount"] == 2
    assert payload["citations"] == []
    assert len(captured) == 1

    messages = captured[0]["messages"]
    assert [message["role"] for message in messages] == [
        "system",
        "user",
        "assistant",
        "user",
        "user",
    ]
    assert messages[1]["content"] == "Mi correo es [EMAIL]"
    assert len(messages[2]["content"]) == 2000
    assert messages[2]["content"] == long_assistant_text.strip()[:2000]
    assert messages[3]["content"] == "Mi tarjeta es [CARD]"
    assert messages[4]["content"] == "Dame la respuesta en texto simple"
    serialized = json.dumps(captured[0], ensure_ascii=False)
    for raw_value in ("ana@example.com", "4111-1111-1111-1111", "4111111111111111"):
        assert raw_value not in serialized


@pytest.mark.asyncio
async def test_gemini_receives_redacted_history_before_latest_user_turn(
    tutor_app_factory: Callable[..., Any],
) -> None:
    captured: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Gemini follow-up"}]}}]},
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Give me the answer in plain text",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": False,
                "history": [
                    {"role": "user", "content": "My email is ana@example.com"},
                    {"role": "assistant", "content": "Save a one-month cushion first."},
                ],
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "gemini"
    assert payload["answer"] == "Gemini follow-up"
    assert payload["redactedCount"] == 1
    assert payload["citations"] == []
    assert len(captured) == 1
    contents = captured[0]["contents"]
    assert [item["role"] for item in contents] == ["user", "model", "user"]
    assert contents[0]["parts"][0]["text"] == "My email is [EMAIL]"
    assert contents[1]["parts"][0]["text"] == "Save a one-month cushion first."
    assert contents[2]["parts"][0]["text"] == "Give me the answer in plain text"
    serialized = json.dumps(captured[0], ensure_ascii=False)
    assert "ana@example.com" not in serialized


@pytest.mark.asyncio
async def test_groq_receives_redacted_history_before_latest_user_turn(
    tutor_app_factory: Callable[..., Any],
) -> None:
    captured: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": "Groq follow-up",
                        }
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "groq",
            "groq_api_key": TEST_GROQ_KEY,
        },
        transport=transport,
    ) as (client, _app):
        response = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "Can you explain that more simply?",
                "lang": "en",
                "region": "GLOBAL",
                "localOnly": False,
                "history": [
                    {"role": "user", "content": "My card is 4111-1111-1111-1111"},
                    {"role": "assistant", "content": "Pay the highest interest rate first."},
                ],
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["source"] == "groq"
    assert payload["answer"] == "Groq follow-up"
    assert payload["redactedCount"] == 1
    assert payload["citations"] == []
    assert len(captured) == 1
    messages = captured[0]["messages"]
    assert [message["role"] for message in messages] == [
        "system",
        "user",
        "assistant",
        "user",
    ]
    assert messages[1]["content"] == "My card is [CARD]"
    assert messages[2]["content"] == "Pay the highest interest rate first."
    assert messages[3]["content"] == "Can you explain that more simply?"
    serialized = json.dumps(captured[0], ensure_ascii=False)
    for raw_value in ("4111-1111-1111-1111", "4111111111111111"):
        assert raw_value not in serialized


@pytest.mark.asyncio
async def test_small_talk_does_not_hijack_followups_or_tone_requests(
    tutor_app_factory: Callable[..., Any],
) -> None:
    calls: list[dict[str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(json.loads(request.content))
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Respuesta del tutor"}]}}]},
        )

    transport = httpx.MockTransport(handler)
    async with tutor_client(
        tutor_app_factory,
        overrides={
            "tutor_cloud_provider": "gemini",
            "gemini_api_key": TEST_GEMINI_KEY,
        },
        transport=transport,
    ) as (client, _app):
        followup = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "gracias",
                "lang": "es",
                "region": "GLOBAL",
                "localOnly": False,
                "history": [
                    {"role": "user", "content": "Que es un fondo de emergencia?"},
                    {"role": "assistant", "content": "Es un respaldo para gastos inesperados."},
                ],
            },
        )
        tone_request = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "explicamelo mas simple",
                "lang": "es",
                "region": "GLOBAL",
                "localOnly": False,
                "history": [
                    {"role": "user", "content": "Que es un fondo de emergencia?"},
                    {"role": "assistant", "content": "Es un respaldo para gastos inesperados."},
                ],
            },
        )
        format_request = await client.post(
            "/api/v1/tutor/ask",
            json={
                "question": "dame la respuesta en texto simple",
                "lang": "es",
                "region": "GLOBAL",
                "localOnly": False,
            },
        )
    assert followup.status_code == 200, followup.text
    assert tone_request.status_code == 200, tone_request.text
    assert format_request.status_code == 200, format_request.text
    for response in (followup, tone_request, format_request):
        payload = response.json()
        assert payload["source"] == "gemini"
        assert payload["answer"] == "Respuesta del tutor"
        assert payload["citations"] == []
    assert len(calls) == 3
    assert calls[0]["contents"][-1]["parts"][0]["text"] == "gracias"
    assert calls[1]["contents"][-1]["parts"][0]["text"] == "explicamelo mas simple"
    assert calls[2]["contents"][-1]["parts"][0]["text"] == "dame la respuesta en texto simple"
