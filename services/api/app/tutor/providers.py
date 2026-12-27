from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any, Literal

import httpx

from app.config import Settings
from app.tutor import tools
from app.tutor.tools import ToolExecutionResult

MAX_TOOL_CALLS_PER_REQUEST = 3
_GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

CloudProviderName = Literal["none", "gemini", "groq"]

_HTTP_STATUS_REASONS = {
    400: "bad request",
    401: "unauthorized",
    403: "forbidden",
    404: "model not found",
    408: "request timeout",
    413: "payload too large",
    429: "rate limited",
}


def _provider_http_reason(status_code: int) -> str:
    if status_code in _HTTP_STATUS_REASONS:
        return _HTTP_STATUS_REASONS[status_code]
    if status_code >= 500:
        return "provider server error"
    return "request rejected"


class ProviderError(RuntimeError):
    """Raised when a configured model provider cannot return a valid answer."""


@dataclass(frozen=True)
class ProviderResult:
    answer: str
    tool_results: list[ToolExecutionResult]
    warning_flag: str | None = None


@dataclass(frozen=True)
class _ToolCall:
    name: str
    arguments: dict[str, Any]
    call_id: str | None = None


@dataclass(frozen=True)
class _ExecutedToolCall:
    call: _ToolCall
    result: ToolExecutionResult


def configured_cloud_provider(settings: Settings) -> CloudProviderName:
    """Resolve the server-side cloud provider that has credentials configured."""

    provider = settings.tutor_cloud_provider.strip().lower()
    has_gemini = bool(settings.gemini_api_key.strip())
    has_groq = bool(settings.groq_api_key.strip())
    if provider == "gemini":
        return "gemini" if has_gemini else "none"
    if provider == "groq":
        return "groq" if has_groq else "none"
    if provider == "auto":
        if has_gemini:
            return "gemini"
        if has_groq:
            return "groq"
    return "none"


def _temperature(settings: Settings) -> float:
    return min(max(float(settings.tutor_temperature), 0.0), 0.2)


def _parse_arguments(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str):
        try:
            parsed = json.loads(raw)
        except (TypeError, ValueError):
            return {}
        if isinstance(parsed, dict):
            return parsed
    return {}


def _execute_calls(
    calls: list[_ToolCall],
    max_tool_calls: int,
) -> tuple[list[_ExecutedToolCall], bool]:
    limit = min(MAX_TOOL_CALLS_PER_REQUEST, max(0, max_tool_calls))
    selected = calls[:limit]
    executed = [
        _ExecutedToolCall(
            call=call,
            result=tools.execute_tool(call.name, call.arguments),
        )
        for call in selected
    ]
    return executed, len(calls) > limit


def _tool_result_payload(result: ToolExecutionResult) -> str:
    if result.status == "ok" and result.output is not None:
        return json.dumps(result.output, ensure_ascii=False, separators=(",", ":"))
    error_payload = {
        "errorCode": result.error_code or "tool_error",
        "error": result.error_message or "Tool execution failed",
    }
    return json.dumps(error_payload, ensure_ascii=False, separators=(",", ":"))


def _sanitize_history_turns(history: list[dict[str, str]] | None) -> list[dict[str, str]]:
    turns: list[dict[str, str]] = []
    for turn in history or []:
        if not isinstance(turn, dict):
            continue
        role = turn.get("role")
        content = turn.get("content")
        if role not in {"user", "assistant"} or not isinstance(content, str):
            continue
        cleaned = content.strip()
        if cleaned:
            turns.append({"role": role, "content": cleaned})
    return turns


def _fallback_tool_answer(executed: list[_ExecutedToolCall]) -> str:
    lines = ["Exact FinMentor core tool results:"]
    for item in executed:
        if item.result.status == "ok" and item.result.output is not None:
            lines.append(f"- {item.call.name}: {_tool_result_payload(item.result)}")
        else:
            lines.append(f"- {item.call.name}: error {_tool_result_payload(item.result)}")
    return "\n".join(lines)


class _BaseProvider:
    provider_name = "provider"

    def __init__(
        self,
        settings: Settings,
        *,
        client: httpx.AsyncClient | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
        timeout_seconds: float | None = None,
    ) -> None:
        self._settings = settings
        self._client = client
        self._transport = transport
        configured_timeout = self._configured_timeout(settings)
        self.timeout_seconds = float(
            timeout_seconds if timeout_seconds is not None else configured_timeout
        )
        self.temperature = _temperature(settings)

    def _configured_timeout(self, settings: Settings) -> float:
        return settings.tutor_cloud_timeout_seconds

    def _timeout(self) -> httpx.Timeout:
        return httpx.Timeout(self.timeout_seconds)

    async def _post(
        self,
        url: str,
        payload: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        request_headers = {"Content-Type": "application/json"}
        if headers:
            request_headers.update(headers)
        try:
            if self._client is not None:
                response = await self._client.post(
                    url,
                    json=payload,
                    headers=request_headers,
                    timeout=self._timeout(),
                )
            else:
                client_kwargs: dict[str, Any] = {"timeout": self._timeout()}
                if self._transport is not None:
                    client_kwargs["transport"] = self._transport
                async with httpx.AsyncClient(**client_kwargs) as client:
                    response = await client.post(
                        url,
                        json=payload,
                        headers=request_headers,
                        timeout=self._timeout(),
                    )
            response.raise_for_status()
        except (httpx.TimeoutException, TimeoutError) as exc:
            raise ProviderError(f"{self.provider_name} request timed out") from exc
        except httpx.HTTPStatusError as exc:
            status_code = exc.response.status_code
            reason = _provider_http_reason(status_code)
            raise ProviderError(
                f"{self.provider_name} returned HTTP {status_code} ({reason})"
            ) from exc
        except httpx.HTTPError as exc:
            raise ProviderError(
                f"{self.provider_name} request failed ({type(exc).__name__})"
            ) from exc

        try:
            data = response.json()
        except ValueError as exc:
            raise ProviderError(f"{self.provider_name} returned invalid JSON") from exc
        if not isinstance(data, dict):
            raise ProviderError(f"{self.provider_name} returned an invalid response")
        return data

    async def ask(
        self,
        system_prompt: str,
        question: str,
        *,
        max_tool_calls: int = MAX_TOOL_CALLS_PER_REQUEST,
        history: list[dict[str, str]] | None = None,
    ) -> ProviderResult:
        raise NotImplementedError


class OllamaProvider(_BaseProvider):
    provider_name = "Ollama"

    def _configured_timeout(self, settings: Settings) -> float:
        return settings.ollama_timeout_seconds

    def _chat_url(self) -> str:
        base_url = self._settings.ollama_base_url.strip().rstrip("/")
        if not base_url:
            raise ProviderError("Ollama base URL is not configured")
        if not self._settings.ollama_model.strip():
            raise ProviderError("Ollama model is not configured")
        return f"{base_url}/api/chat"

    async def ask(
        self,
        system_prompt: str,
        question: str,
        *,
        max_tool_calls: int = MAX_TOOL_CALLS_PER_REQUEST,
        history: list[dict[str, str]] | None = None,
    ) -> ProviderResult:
        url = self._chat_url()
        history_turns = _sanitize_history_turns(history)
        base_messages: list[dict[str, Any]] = [
            {"role": "system", "content": system_prompt},
            *[{"role": turn["role"], "content": turn["content"]} for turn in history_turns],
            {"role": "user", "content": question},
        ]
        first_payload = {
            "model": self._settings.ollama_model.strip(),
            "messages": base_messages,
            "tools": tools.get_tool_definitions(),
            "stream": False,
            "keep_alive": "2m",
            "options": {"temperature": self.temperature},
        }
        data = await self._post(url, first_payload)
        message = data.get("message")
        if not isinstance(message, dict):
            raise ProviderError("Ollama response is missing a message object")

        calls = _parse_ollama_calls(message.get("tool_calls"))
        if not calls:
            content = message.get("content")
            if not isinstance(content, str) or not content.strip():
                raise ProviderError("Ollama returned an empty answer")
            return ProviderResult(answer=content.strip(), tool_results=[])

        executed, truncated = _execute_calls(calls, max_tool_calls)
        results = [item.result for item in executed]
        assistant_content = message.get("content")
        assistant_message = {
            "role": "assistant",
            "content": assistant_content if isinstance(assistant_content, str) else "",
            "tool_calls": [
                {
                    "function": {
                        "name": item.call.name,
                        "arguments": item.call.arguments,
                    }
                }
                for item in executed
            ],
        }
        followup_messages = [
            *base_messages,
            assistant_message,
            *[
                {
                    "role": "tool",
                    "tool_name": item.call.name,
                    "content": _tool_result_payload(item.result),
                }
                for item in executed
            ],
        ]
        followup_payload = {
            "model": self._settings.ollama_model.strip(),
            "messages": followup_messages,
            "stream": False,
            "keep_alive": "2m",
            "options": {"temperature": self.temperature},
        }
        followup_data = await self._post(url, followup_payload)
        followup_message = followup_data.get("message")
        content = followup_message.get("content") if isinstance(followup_message, dict) else None
        answer = content.strip() if isinstance(content, str) and content.strip() else ""
        if not answer:
            answer = _fallback_tool_answer(executed)
        warning = "tool_calls_truncated" if truncated else None
        return ProviderResult(answer=answer, tool_results=results, warning_flag=warning)


def _parse_ollama_calls(raw_calls: Any) -> list[_ToolCall]:
    if not isinstance(raw_calls, list):
        return []
    calls: list[_ToolCall] = []
    for item in raw_calls:
        if not isinstance(item, dict):
            continue
        function = item.get("function")
        if not isinstance(function, dict):
            continue
        name = function.get("name")
        if not isinstance(name, str):
            name = ""
        calls.append(_ToolCall(name=name, arguments=_parse_arguments(function.get("arguments"))))
    return calls


class GroqProvider(_BaseProvider):
    provider_name = "Groq"

    def _headers(self) -> dict[str, str]:
        api_key = self._settings.groq_api_key.strip()
        if not api_key:
            raise ProviderError("Groq API key is not configured")
        if not self._settings.groq_model.strip():
            raise ProviderError("Groq model is not configured")
        return {"Authorization": f"Bearer {api_key}"}

    async def ask(
        self,
        system_prompt: str,
        question: str,
        *,
        max_tool_calls: int = MAX_TOOL_CALLS_PER_REQUEST,
        history: list[dict[str, str]] | None = None,
    ) -> ProviderResult:
        headers = self._headers()
        history_turns = _sanitize_history_turns(history)
        base_messages: list[dict[str, Any]] = [
            {"role": "system", "content": system_prompt},
            *[{"role": turn["role"], "content": turn["content"]} for turn in history_turns],
            {"role": "user", "content": question},
        ]
        first_payload = {
            "model": self._settings.groq_model.strip(),
            "messages": base_messages,
            "temperature": self.temperature,
            "tools": tools.get_tool_definitions(),
            "tool_choice": "auto",
        }
        data = await self._post(_GROQ_CHAT_URL, first_payload, headers=headers)
        message = _openai_message(data, "Groq")
        calls = _parse_openai_calls(message.get("tool_calls"))
        if not calls:
            content = message.get("content")
            if not isinstance(content, str) or not content.strip():
                raise ProviderError("Groq returned an empty answer")
            return ProviderResult(answer=content.strip(), tool_results=[])

        executed, truncated = _execute_calls(calls, max_tool_calls)
        results = [item.result for item in executed]
        assistant_tool_calls: list[dict[str, Any]] = []
        tool_messages: list[dict[str, Any]] = []
        for index, item in enumerate(executed):
            call_id = item.call.call_id or f"call_{index}"
            assistant_tool_calls.append(
                {
                    "id": call_id,
                    "type": "function",
                    "function": {
                        "name": item.call.name,
                        "arguments": json.dumps(
                            item.call.arguments,
                            ensure_ascii=False,
                            separators=(",", ":"),
                        ),
                    },
                }
            )
            tool_messages.append(
                {
                    "role": "tool",
                    "tool_call_id": call_id,
                    "name": item.call.name,
                    "content": _tool_result_payload(item.result),
                }
            )

        assistant_content = message.get("content")
        followup_messages = [
            *base_messages,
            {
                "role": "assistant",
                "content": assistant_content if isinstance(assistant_content, str) else "",
                "tool_calls": assistant_tool_calls,
            },
            *tool_messages,
        ]
        followup_payload = {
            "model": self._settings.groq_model.strip(),
            "messages": followup_messages,
            "temperature": self.temperature,
        }
        followup_data = await self._post(_GROQ_CHAT_URL, followup_payload, headers=headers)
        followup_message = _openai_message(followup_data, "Groq")
        content = followup_message.get("content")
        answer = content.strip() if isinstance(content, str) and content.strip() else ""
        if not answer:
            answer = _fallback_tool_answer(executed)
        warning = "tool_calls_truncated" if truncated else None
        return ProviderResult(answer=answer, tool_results=results, warning_flag=warning)


def _openai_message(data: dict[str, Any], provider_name: str) -> dict[str, Any]:
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices:
        raise ProviderError(f"{provider_name} response is missing choices")
    first_choice = choices[0]
    if not isinstance(first_choice, dict):
        raise ProviderError(f"{provider_name} returned an invalid choice")
    message = first_choice.get("message")
    if not isinstance(message, dict):
        raise ProviderError(f"{provider_name} response is missing a message object")
    return message


def _parse_openai_calls(raw_calls: Any) -> list[_ToolCall]:
    if not isinstance(raw_calls, list):
        return []
    calls: list[_ToolCall] = []
    for item in raw_calls:
        if not isinstance(item, dict):
            continue
        function = item.get("function")
        if not isinstance(function, dict):
            continue
        name = function.get("name")
        if not isinstance(name, str):
            name = ""
        raw_call_id = item.get("id")
        call_id = raw_call_id if isinstance(raw_call_id, str) and raw_call_id else None
        calls.append(
            _ToolCall(
                name=name,
                arguments=_parse_arguments(function.get("arguments")),
                call_id=call_id,
            )
        )
    return calls


class GeminiProvider(_BaseProvider):
    provider_name = "Gemini"

    def _headers(self) -> dict[str, str]:
        api_key = self._settings.gemini_api_key.strip()
        if not api_key:
            raise ProviderError("Gemini API key is not configured")
        return {"x-goog-api-key": api_key}

    def _endpoint(self) -> str:
        model = self._settings.gemini_model.strip()
        if not model:
            raise ProviderError("Gemini model is not configured")
        return f"{_GEMINI_BASE_URL}/{model}:generateContent"

    def _generation_config(self) -> dict[str, Any]:
        return {"temperature": self.temperature}

    async def ask(
        self,
        system_prompt: str,
        question: str,
        *,
        max_tool_calls: int = MAX_TOOL_CALLS_PER_REQUEST,
        history: list[dict[str, str]] | None = None,
    ) -> ProviderResult:
        headers = self._headers()
        url = self._endpoint()
        system_instruction = {"parts": [{"text": system_prompt}]}
        history_turns = _sanitize_history_turns(history)
        base_contents: list[dict[str, Any]] = [
            *[
                {
                    "role": "model" if turn["role"] == "assistant" else "user",
                    "parts": [{"text": turn["content"]}],
                }
                for turn in history_turns
            ],
            {"role": "user", "parts": [{"text": question}]},
        ]
        first_payload = {
            "systemInstruction": system_instruction,
            "contents": base_contents,
            "tools": [{"functionDeclarations": _gemini_function_declarations()}],
            "generationConfig": self._generation_config(),
        }
        data = await self._post(url, first_payload, headers=headers)
        parts = _gemini_parts(data)
        calls, texts = _parse_gemini_parts(parts)
        if not calls:
            answer = "".join(texts).strip()
            if not answer:
                raise ProviderError("Gemini returned an empty answer")
            return ProviderResult(answer=answer, tool_results=[])

        executed, truncated = _execute_calls(calls, max_tool_calls)
        results = [item.result for item in executed]
        model_parts = [
            {
                "functionCall": {
                    "name": item.call.name,
                    "args": item.call.arguments,
                }
            }
            for item in executed
        ]
        response_parts = [
            {
                "functionResponse": {
                    "name": item.call.name,
                    "response": _gemini_tool_response(item.result),
                }
            }
            for item in executed
        ]
        followup_payload = {
            "systemInstruction": system_instruction,
            "contents": [
                *base_contents,
                {"role": "model", "parts": model_parts},
                {"role": "user", "parts": response_parts},
            ],
            "generationConfig": self._generation_config(),
        }
        followup_data = await self._post(url, followup_payload, headers=headers)
        followup_parts = _gemini_parts(followup_data)
        _, followup_texts = _parse_gemini_parts(followup_parts)
        answer = "".join(followup_texts).strip()
        if not answer:
            answer = _fallback_tool_answer(executed)
        warning = "tool_calls_truncated" if truncated else None
        return ProviderResult(answer=answer, tool_results=results, warning_flag=warning)


def _gemini_function_declarations() -> list[dict[str, Any]]:
    declarations: list[dict[str, Any]] = []
    for definition in tools.get_tool_definitions():
        function = definition.get("function")
        if not isinstance(function, dict):
            continue
        declarations.append(
            {
                "name": function.get("name", ""),
                "description": function.get("description", ""),
                "parameters": function.get("parameters", {}),
            }
        )
    return declarations


def _gemini_parts(data: dict[str, Any]) -> list[Any]:
    candidates = data.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        raise ProviderError("Gemini response is missing candidates")
    candidate = candidates[0]
    if not isinstance(candidate, dict):
        raise ProviderError("Gemini returned an invalid candidate")
    content = candidate.get("content")
    if not isinstance(content, dict):
        raise ProviderError("Gemini response is missing content")
    parts = content.get("parts")
    if not isinstance(parts, list):
        raise ProviderError("Gemini response is missing content parts")
    return parts


def _parse_gemini_parts(parts: list[Any]) -> tuple[list[_ToolCall], list[str]]:
    calls: list[_ToolCall] = []
    texts: list[str] = []
    for part in parts:
        if not isinstance(part, dict):
            continue
        text = part.get("text")
        if isinstance(text, str):
            texts.append(text)
        function_call = part.get("functionCall")
        if not isinstance(function_call, dict):
            continue
        name = function_call.get("name")
        if not isinstance(name, str):
            name = ""
        raw_args = function_call.get("args")
        arguments = raw_args if isinstance(raw_args, dict) else {}
        calls.append(_ToolCall(name=name, arguments=arguments))
    return calls, texts


def _gemini_tool_response(result: ToolExecutionResult) -> dict[str, Any]:
    if result.status == "ok" and result.output is not None:
        return result.output
    return {
        "error": {
            "code": result.error_code or "tool_error",
            "message": result.error_message or "Tool execution failed",
        }
    }
