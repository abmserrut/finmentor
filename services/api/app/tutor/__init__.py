"""Phase 4 tutor foundation: safe tools, cited knowledge, and PII redaction."""

from app.tutor.pii import PiiCategory, PiiRedactionResult, redact_pii
from app.tutor.prompts import build_tutor_system_prompt
from app.tutor.rag import (
    KnowledgeCard,
    KnowledgeHit,
    KnowledgeLanguage,
    KnowledgeRegion,
    load_knowledge_corpus,
    retrieve_knowledge,
)
from app.tutor.small_talk import (
    SmallTalkIntent,
    build_small_talk_reply,
    detect_small_talk_intent,
)
from app.tutor.tools import (
    ToolExecutionResult,
    execute_tool,
    get_tool_definitions,
)

__all__ = [
    "KnowledgeCard",
    "KnowledgeHit",
    "KnowledgeLanguage",
    "KnowledgeRegion",
    "PiiCategory",
    "PiiRedactionResult",
    "SmallTalkIntent",
    "ToolExecutionResult",
    "build_small_talk_reply",
    "build_tutor_system_prompt",
    "detect_small_talk_intent",
    "execute_tool",
    "get_tool_definitions",
    "load_knowledge_corpus",
    "redact_pii",
    "retrieve_knowledge",
]
