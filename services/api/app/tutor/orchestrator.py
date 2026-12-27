from __future__ import annotations

import json
import logging
import re
import time
import unicodedata
from typing import Any

import httpx

from app.config import Settings
from app.models import Profile
from app.schemas.tutor import (
    TutorAskRequest,
    TutorAskResponse,
    TutorCitation,
    TutorSource,
    TutorToolResult,
)
from app.tutor import tools
from app.tutor.pii import redact_pii
from app.tutor.prompts import build_tutor_system_prompt
from app.tutor.providers import (
    GeminiProvider,
    GroqProvider,
    OllamaProvider,
    ProviderError,
    ProviderResult,
    configured_cloud_provider,
)
from app.tutor.rag import KnowledgeHit, retrieve_knowledge
from app.tutor.small_talk import build_small_talk_reply, detect_small_talk_intent
from app.tutor.tools import ToolExecutionResult

logger = logging.getLogger(__name__)

TOP_K = 3
MAX_TOOL_CALLS = 3

_QUERY_TOKEN_PATTERN = re.compile(r"[a-z0-9]+")

_TONE_OR_FOLLOWUP_PATTERNS = (
    re.compile(r"\btexto (?:mas )?simple\b"),
    re.compile(r"\b(?:en|in) (?:espanol|spanish|ingles|english)\b"),
    re.compile(r"\b(?:dame|dime|give me|just give me) (?:la |the )?(?:respuesta|answer)\b"),
    re.compile(r"\b(?:solo|just|only) (?:la |the )?(?:respuesta|answer)\b"),
    re.compile(r"\b(?:respuesta|answer) (?:corta|corto|breve|simple|short|brief)\b"),
    re.compile(
        r"\b(?:explicamelo|explicame|explica|tell me|say it) "
        r"(?:mas|de nuevo|otra vez|again|simpler|mas simple)\b"
    ),
    re.compile(r"\b(?:mas|more) (?:simple|simply|sencillo|claro|corto|breve|despacio)\b"),
    re.compile(r"\b(?:plain|simple) (?:text|language|terms)\b"),
    re.compile(r"\b(?:explain|say|tell) (?:that|it|this)? ?(?:more )?(?:simply|again)\b"),
    re.compile(r"\b(?:cuentame|dime|tell me) mas\b"),
    re.compile(r"\b(?:de nuevo|otra vez|una vez mas|repeat that|say that again|again please)\b"),
    re.compile(r"\b(?:continua|continue|sigue|go on)\b"),
    re.compile(r"\b(?:y eso|como asi|que quisiste decir|what do you mean|why is that)\b"),
    re.compile(r"\b(?:sin|no|without) markdown\b"),
)

_FOLLOWUP_OR_FORMAT_TERMS = frozenset(
    {
        "answer",
        "anterior",
        "asi",
        "breve",
        "brief",
        "claro",
        "como",
        "continue",
        "continua",
        "corta",
        "corto",
        "cuentame",
        "dame",
        "de",
        "despacio",
        "dime",
        "english",
        "en",
        "espanol",
        "explica",
        "explicame",
        "explicamelo",
        "explain",
        "format",
        "formato",
        "give",
        "hola",
        "idioma",
        "igual",
        "in",
        "ingles",
        "just",
        "language",
        "markdown",
        "mas",
        "menos",
        "more",
        "nuevo",
        "ok",
        "okay",
        "otra",
        "palabras",
        "plain",
        "previous",
        "simply",
        "repeat",
        "repite",
        "respuesta",
        "responde",
        "responder",
        "sencilla",
        "sencillo",
        "short",
        "simple",
        "sin",
        "spanish",
        "tell",
        "text",
        "texto",
        "thanks",
        "thank",
        "veces",
        "vez",
        "without",
        "words",
    }
)

_QUERY_STOPWORDS = frozenset(
    {
        "a",
        "al",
        "and",
        "are",
        "as",
        "at",
        "be",
        "by",
        "con",
        "de",
        "del",
        "el",
        "en",
        "es",
        "for",
        "from",
        "in",
        "is",
        "it",
        "la",
        "las",
        "lo",
        "los",
        "of",
        "on",
        "or",
        "para",
        "por",
        "que",
        "se",
        "to",
        "un",
        "una",
        "with",
        "y",
        "about",
        "again",
        "all",
        "also",
        "another",
        "any",
        "both",
        "briefly",
        "can",
        "could",
        "debo",
        "deberia",
        "did",
        "do",
        "does",
        "each",
        "either",
        "eso",
        "esta",
        "este",
        "esto",
        "favor",
        "few",
        "hace",
        "hacer",
        "hago",
        "he",
        "her",
        "here",
        "him",
        "his",
        "how",
        "i",
        "its",
        "just",
        "many",
        "me",
        "mi",
        "mis",
        "much",
        "my",
        "necesito",
        "now",
        "other",
        "our",
        "own",
        "plain",
        "please",
        "puedes",
        "puedo",
        "quiero",
        "really",
        "saber",
        "same",
        "segun",
        "she",
        "should",
        "simply",
        "sobre",
        "some",
        "son",
        "su",
        "such",
        "sus",
        "tengo",
        "than",
        "that",
        "the",
        "their",
        "them",
        "then",
        "there",
        "these",
        "they",
        "this",
        "those",
        "too",
        "tu",
        "tus",
        "us",
        "very",
        "we",
        "what",
        "when",
        "where",
        "which",
        "who",
        "why",
        "would",
        "you",
        "your",
    }
)


def _normalize_ascii(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text.lower())
    return normalized.encode("ascii", "ignore").decode("ascii")


def _is_tone_or_followup_request(question: str) -> bool:
    normalized = _normalize_ascii(question)
    return any(pattern.search(normalized) for pattern in _TONE_OR_FOLLOWUP_PATTERNS)


def _meaningful_query_terms(question: str) -> set[str]:
    tokens = _QUERY_TOKEN_PATTERN.findall(_normalize_ascii(question))
    return {
        token
        for token in tokens
        if len(token) > 1
        and token not in _QUERY_STOPWORDS
        and token not in _FOLLOWUP_OR_FORMAT_TERMS
    }


def _has_confident_citation_overlap(question: str, hit: KnowledgeHit) -> bool:
    query_terms = _meaningful_query_terms(question)
    if not query_terms:
        return False
    hit_tokens = set(
        _QUERY_TOKEN_PATTERN.findall(
            _normalize_ascii(f"{hit.title} {hit.topic} {hit.body} {hit.source_title}")
        )
    )
    return bool(query_terms & hit_tokens)


DISCLAIMERS = {
    "en": (
        "Educational guidance only. This is not legal, tax, or investment advice. "
        "Confirm important decisions with official sources or a qualified professional."
    ),
    "es": (
        "Orientacion educativa solamente. Esto no es asesoria legal, tributaria ni de "
        "inversion. Confirma las decisiones importantes con fuentes oficiales o un "
        "profesional calificado."
    ),
}


def get_disclaimer(lang: str) -> str:
    return DISCLAIMERS.get(lang, DISCLAIMERS["en"])


def _to_citation(hit: KnowledgeHit) -> TutorCitation:
    return TutorCitation(
        id=hit.id,
        title=hit.title,
        version=hit.version,
        effective_date=hit.effective_date,
        source_title=hit.source_title,
        score=hit.score,
    )


def _to_schema_tool_result(result: ToolExecutionResult) -> TutorToolResult:
    if result.status == "ok":
        return TutorToolResult(
            name=result.name,
            ok=True,
            output=result.output,
            error=None,
        )
    error = result.error_message or result.error_code or "Tool execution failed"
    return TutorToolResult(name=result.name, ok=False, output=None, error=error)


def _tool_result_json(result: ToolExecutionResult) -> str:
    if result.status == "ok" and result.output is not None:
        return json.dumps(result.output, ensure_ascii=False, separators=(",", ":"))
    payload = {
        "errorCode": result.error_code or "tool_error",
        "error": result.error_message or "Tool execution failed",
    }
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


def _append_explicit_tool_results(
    system_prompt: str,
    results: list[ToolExecutionResult],
) -> str:
    lines = [
        system_prompt,
        "",
        "Allowlisted tool results already executed by the server:",
    ]
    for result in results:
        lines.append(f"- {result.name}: {_tool_result_json(result)}")
    return "\n".join(lines)


_NO_TOOL_PATTERNS = (
    re.compile(r"^no se ejecut[oó] ninguna herramienta.*$", re.IGNORECASE),
    re.compile(r"^no se ejecutaron (?:ninguna|herramientas).*$", re.IGNORECASE),
    re.compile(r"^no se realiz[oó] ninguna herramienta.*$", re.IGNORECASE),
    re.compile(
        r"^no calculation (?:tool|tools) (?:was|were) (?:executed|run|used)\b.*$",
        re.IGNORECASE,
    ),
    re.compile(r"^no tools (?:was|were) (?:executed|run|used)\b.*$", re.IGNORECASE),
    re.compile(r"^no se recuperaron tarjetas de conocimiento\b.*$", re.IGNORECASE),
    re.compile(r"^no knowledge cards were retrieved\b.*$", re.IGNORECASE),
)
_SOURCE_HEADING_PATTERN = re.compile(
    r"^(?:#{1,6}\s*)?(?:\*\*)?(?:fuentes|sources)(?:\*\*)?\s*:\s*$",
    re.IGNORECASE,
)
_INLINE_SOURCE_PATTERN = re.compile(
    r"^(?:[-*\u2022]\s*)?(?:#{1,6}\s*)?(?:\*\*)?(?:fuentes|sources)(?:\*\*)?\s*:",
    re.IGNORECASE,
)
_INLINE_SOURCE_TRIM_PATTERN = re.compile(
    r"\s*(?:\*\*)?(?:fuentes|sources)(?:\*\*)?\s*:\s*.*\|\s*"
    r"(?:version|effective|source)\b.*$",
    re.IGNORECASE,
)
_METADATA_CITATION_PATTERN = re.compile(
    r"\|\s*(?:version\s+\S+|effective\s+\S+|source\s+.+)",
    re.IGNORECASE,
)
_DISCLAIMER_PREFIXES = (
    "orientacion educativa solamente",
    "orientaci\u00f3n educativa solamente",
    "educational guidance only",
)


def _clean_answer_body(answer: str) -> str:
    lines = answer.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    cleaned: list[str] = []
    skipping_sources = False
    for raw_line in lines:
        line = raw_line.rstrip()
        stripped = line.strip()
        lowered = stripped.lower()

        if skipping_sources:
            if not stripped:
                skipping_sources = False
                continue
            if stripped.startswith(("-", "*", "\u2022")) or _METADATA_CITATION_PATTERN.search(
                stripped
            ):
                continue
            skipping_sources = False

        if _SOURCE_HEADING_PATTERN.match(stripped):
            skipping_sources = True
            continue
        if _INLINE_SOURCE_PATTERN.match(stripped):
            continue
        if _INLINE_SOURCE_TRIM_PATTERN.search(line):
            line = _INLINE_SOURCE_TRIM_PATTERN.sub("", line).rstrip()
            stripped = line.strip()
            lowered = stripped.lower()
            if not stripped:
                continue
        if any(pattern.match(stripped) for pattern in _NO_TOOL_PATTERNS):
            continue
        if stripped.startswith(("-", "*", "\u2022")) and _METADATA_CITATION_PATTERN.search(
            stripped
        ):
            continue
        if lowered.startswith(_DISCLAIMER_PREFIXES):
            continue
        cleaned.append(line)

    text = "\n".join(cleaned)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _offline_answer(
    lang: str,
    hits: list[KnowledgeHit],
    tool_results: list[TutorToolResult],
) -> str:
    if tool_results:
        lines = ["Resultados exactos de FinMentor:" if lang == "es" else "Exact FinMentor results:"]
        for item in tool_results:
            if item.ok and item.output is not None:
                serialized = json.dumps(item.output, ensure_ascii=False, separators=(",", ":"))
                lines.append(f"- {item.name}: {serialized}")
            else:
                lines.append(f"- {item.name}: error: {item.error or 'Tool execution failed'}")
        return "\n".join(lines)

    if hits:
        return hits[0].body.strip()

    if lang == "es":
        return (
            "No tengo una guia guardada para esa pregunta ahora mismo. Prueba con un "
            "concepto financiero, una oferta o tu siguiente paso."
        )
    return (
        "I do not have a saved guide for that question yet. Try a money concept, "
        "an offer, or your next step."
    )


def _build_cloud_provider(
    provider_name: str,
    settings: Settings,
    transport: httpx.AsyncBaseTransport | None,
) -> GroqProvider | GeminiProvider:
    if provider_name == "gemini":
        if transport is None:
            return GeminiProvider(settings)
        return GeminiProvider(settings, transport=transport)
    if transport is None:
        return GroqProvider(settings)
    return GroqProvider(settings, transport=transport)


def _build_ollama_provider(
    settings: Settings,
    transport: httpx.AsyncBaseTransport | None,
) -> OllamaProvider:
    if transport is None:
        return OllamaProvider(settings)
    return OllamaProvider(settings, transport=transport)


async def _run_provider(
    provider: Any,
    system_prompt: str,
    question: str,
    max_tool_calls: int,
    history: list[dict[str, str]] | None = None,
) -> ProviderResult:
    result = await provider.ask(
        system_prompt,
        question,
        max_tool_calls=max_tool_calls,
        history=history or [],
    )
    if not isinstance(result.answer, str) or not result.answer.strip():
        raise ProviderError("Provider returned an empty answer")
    return result


def _safe_provider_failure_reason(exc: Exception) -> str:
    if isinstance(exc, ProviderError):
        reason = str(exc).strip()
        return reason or "provider error"
    return "unexpected provider error"


async def orchestrate_tutor_ask(
    payload: TutorAskRequest,
    settings: Settings,
    *,
    profile: Profile | None = None,
    http_transport: httpx.AsyncBaseTransport | None = None,
) -> TutorAskResponse:
    started = time.perf_counter()
    redaction = redact_pii(payload.question)
    cleaned_question = redaction.cleaned
    redacted_count = redaction.redacted_count
    history: list[dict[str, str]] = []
    for turn in payload.history:
        turn_redaction = redact_pii(turn.content)
        redacted_count += turn_redaction.redacted_count
        cleaned_turn = turn_redaction.cleaned.strip()
        if cleaned_turn:
            history.append({"role": turn.role, "content": cleaned_turn})
    effective_local_only = bool(payload.local_only or (profile is not None and profile.local_only))
    tone_or_followup_request = _is_tone_or_followup_request(cleaned_question)

    small_talk_intent = (
        detect_small_talk_intent(cleaned_question)
        if payload.tool_request is None and not history and not tone_or_followup_request
        else None
    )
    if small_talk_intent is not None:
        latency_ms = max(0, int((time.perf_counter() - started) * 1000))
        return TutorAskResponse(
            answer=build_small_talk_reply(small_talk_intent, payload.lang),
            source="offline_rag",
            local_only_enforced=effective_local_only,
            redacted_count=redacted_count,
            citations=[],
            tool_results=[],
            warning_flag=None,
            disclaimer=get_disclaimer(payload.lang),
            latency_ms=latency_ms,
        )

    explicit_results: list[ToolExecutionResult] = []
    if payload.tool_request is not None:
        explicit_results.append(
            tools.execute_tool(payload.tool_request.name, payload.tool_request.arguments)
        )

    hits = retrieve_knowledge(
        cleaned_question,
        lang=payload.lang,
        region=payload.region,
        top_k=TOP_K,
    )
    if history or tone_or_followup_request:
        hits = [hit for hit in hits if _has_confident_citation_overlap(cleaned_question, hit)]
    citations = [_to_citation(hit) for hit in hits]
    system_prompt = build_tutor_system_prompt(payload.lang, payload.region, hits)
    if explicit_results:
        system_prompt = _append_explicit_tool_results(system_prompt, explicit_results)

    mode = settings.tutor_mode.strip().lower()
    offline_forced = mode in {"offline", "offline_rag"}
    max_model_tool_calls = max(0, MAX_TOOL_CALLS - len(explicit_results))

    answer: str | None = None
    source: TutorSource = "offline_rag"
    warning_flag: str | None = None
    provider_results: list[ToolExecutionResult] = []
    cloud_failed = False
    cloud_provider = "none" if offline_forced else configured_cloud_provider(settings)

    if not effective_local_only and not offline_forced and cloud_provider != "none":
        try:
            provider = _build_cloud_provider(cloud_provider, settings, http_transport)
            result = await _run_provider(
                provider,
                system_prompt,
                cleaned_question,
                max_model_tool_calls,
                history=history,
            )
        except Exception as exc:
            logger.warning(
                "Tutor %s cloud provider unavailable (%s: %s)",
                cloud_provider,
                type(exc).__name__,
                _safe_provider_failure_reason(exc),
            )
            cloud_failed = True
            warning_flag = "provider_fallback_offline"
        else:
            answer = _clean_answer_body(result.answer) or result.answer.strip()
            provider_results.extend(getattr(result, "tool_results", []) or [])
            source = cloud_provider
            warning_flag = getattr(result, "warning_flag", None)

    ollama_configured = bool(settings.ollama_model.strip() and settings.ollama_base_url.strip())
    ollama_allowed = (
        not offline_forced
        and payload.use_local_llm
        and ollama_configured
        and max_model_tool_calls > 0
    )
    if answer is None and ollama_allowed:
        try:
            provider = _build_ollama_provider(settings, http_transport)
            result = await _run_provider(
                provider,
                system_prompt,
                cleaned_question,
                max_model_tool_calls,
                history=history,
            )
        except Exception as exc:
            logger.warning(
                "Tutor Ollama provider unavailable (%s: %s)",
                type(exc).__name__,
                _safe_provider_failure_reason(exc),
            )
            if cloud_failed or not effective_local_only:
                warning_flag = "provider_fallback_offline"
            else:
                warning_flag = "local_llm_unavailable"
        else:
            answer = _clean_answer_body(result.answer) or result.answer.strip()
            provider_results.extend(getattr(result, "tool_results", []) or [])
            source = "ollama"
            provider_warning = getattr(result, "warning_flag", None)
            if provider_warning:
                warning_flag = provider_warning
            elif cloud_failed:
                warning_flag = "cloud_fallback_ollama"

    all_core_results = [*explicit_results, *provider_results]
    all_tool_results = [_to_schema_tool_result(item) for item in all_core_results]
    if answer is None:
        answer = _clean_answer_body(_offline_answer(payload.lang, hits, all_tool_results))
        source = "offline_rag"
        if warning_flag is None:
            if offline_forced:
                warning_flag = "offline_mode"
            elif not effective_local_only:
                if cloud_provider == "none":
                    warning_flag = "cloud_provider_unavailable"
                else:
                    warning_flag = "provider_fallback_offline"
            elif payload.use_local_llm:
                warning_flag = "local_llm_unavailable"

    latency_ms = max(0, int((time.perf_counter() - started) * 1000))
    return TutorAskResponse(
        answer=answer,
        source=source,
        local_only_enforced=effective_local_only,
        redacted_count=redacted_count,
        citations=citations,
        tool_results=all_tool_results,
        warning_flag=warning_flag,
        disclaimer=get_disclaimer(payload.lang),
        latency_ms=latency_ms,
    )
