from __future__ import annotations

from typing import Any, Literal

from pydantic import Field, field_validator

from app.schemas.common import ReadModel, WriteModel

TutorLanguage = Literal["en", "es"]
TutorSource = Literal["gemini", "groq", "ollama", "offline_rag"]


class TutorToolCallRequest(WriteModel):
    name: str = Field(min_length=1, max_length=80)
    arguments: dict[str, Any] = Field(default_factory=dict)


class TutorAskRequest(WriteModel):
    question: str = Field(min_length=1, max_length=4000)
    lang: TutorLanguage = "es"
    region: str = Field(default="GLOBAL", min_length=1, max_length=32)
    local_only: bool = True
    use_local_llm: bool = False
    tool_request: TutorToolCallRequest | None = None

    @field_validator("question")
    @classmethod
    def require_non_empty_question(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("question must not be empty")
        return value


class TutorCitation(ReadModel):
    id: str
    title: str
    version: str
    effective_date: str
    source_title: str
    score: float = Field(ge=0.0, le=1.0)


class TutorToolResult(ReadModel):
    name: str
    ok: bool
    output: dict[str, Any] | None = None
    error: str | None = None


class TutorAskResponse(ReadModel):
    answer: str
    source: TutorSource
    local_only_enforced: bool
    redacted_count: int = Field(ge=0)
    citations: list[TutorCitation] = Field(default_factory=list)
    tool_results: list[TutorToolResult] = Field(default_factory=list)
    warning_flag: str | None = None
    disclaimer: str
    latency_ms: int = Field(ge=0)


class TutorStatusResponse(ReadModel):
    mode: str
    cloud_provider_configured: bool
    cloud_provider: str
    ollama_model_configured: bool
    ollama_model: str
    rate_limit_per_minute: int = Field(gt=0)
    rate_limit_per_day: int = Field(gt=0)
    tools: list[str] = Field(default_factory=list)
    knowledge_entries: int = Field(ge=0)
