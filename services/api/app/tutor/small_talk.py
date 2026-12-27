from __future__ import annotations

import re
import unicodedata
from typing import Literal

SmallTalkIntent = Literal["greeting", "thanks", "greeting_thanks"]

_GREETING_TOKENS = frozenset(
    {
        "hola",
        "buenas",
        "buenos",
        "buen",
        "dia",
        "dias",
        "tarde",
        "tardes",
        "noche",
        "noches",
        "saludos",
        "hi",
        "hello",
        "hey",
        "greetings",
        "morning",
        "afternoon",
        "evening",
    }
)

_THANKS_TOKENS = frozenset(
    {
        "gracias",
        "agradezco",
        "agradecido",
        "agradecida",
        "thanks",
        "thank",
        "thx",
        "ty",
    }
)

_FILLER_TOKENS = frozenset(
    {
        "a",
        "al",
        "amiga",
        "amigo",
        "are",
        "ayuda",
        "bien",
        "colega",
        "como",
        "de",
        "del",
        "doing",
        "el",
        "esta",
        "estas",
        "favor",
        "finmentor",
        "for",
        "friend",
        "going",
        "good",
        "great",
        "help",
        "how",
        "hoy",
        "it",
        "just",
        "la",
        "las",
        "los",
        "lot",
        "me",
        "mi",
        "much",
        "muchas",
        "mucho",
        "muy",
        "my",
        "nada",
        "nice",
        "ok",
        "okay",
        "only",
        "perfect",
        "perfecto",
        "por",
        "que",
        "s",
        "si",
        "so",
        "solo",
        "tal",
        "the",
        "there",
        "todo",
        "tu",
        "tus",
        "tutor",
        "un",
        "una",
        "up",
        "very",
        "what",
        "y",
        "you",
        "your",
    }
)

_TOKEN_PATTERN = re.compile(r"[a-z]+")

_REPLIES: dict[str, dict[SmallTalkIntent, str]] = {
    "es": {
        "greeting": (
            "¡Hola! Soy tu tutor FinMentor. ¿Qué concepto, oferta o siguiente paso "
            "quieres revisar hoy?"
        ),
        "thanks": (
            "¡Con gusto! Cuando quieras seguimos con otra duda financiera o "
            "revisamos tu siguiente paso."
        ),
        "greeting_thanks": "¡Hola! Con gusto. ¿Qué te gustaría revisar ahora?",
    },
    "en": {
        "greeting": (
            "Hi! I am your FinMentor tutor. Which concept, offer, or next step "
            "would you like to review today?"
        ),
        "thanks": (
            "You are welcome! Whenever you are ready, ask another money question "
            "or review your next step."
        ),
        "greeting_thanks": "Hi! You are welcome. What would you like to review now?",
    },
}


def _tokenize(question: str) -> list[str]:
    normalized = unicodedata.normalize("NFKD", question.lower())
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii")
    return _TOKEN_PATTERN.findall(ascii_text)


def detect_small_talk_intent(question: str) -> SmallTalkIntent | None:
    tokens = _tokenize(question)
    if not tokens or len(tokens) > 10:
        return None

    has_greeting = any(token in _GREETING_TOKENS for token in tokens)
    has_thanks = any(token in _THANKS_TOKENS for token in tokens)
    if not has_greeting and not has_thanks:
        return None

    allowed = _GREETING_TOKENS | _THANKS_TOKENS | _FILLER_TOKENS
    if any(token not in allowed for token in tokens):
        return None

    if has_greeting and has_thanks:
        return "greeting_thanks"
    return "greeting" if has_greeting else "thanks"


def build_small_talk_reply(intent: SmallTalkIntent, lang: str) -> str:
    normalized_lang = lang.strip().lower()
    replies = _REPLIES["es"] if normalized_lang == "es" else _REPLIES["en"]
    return replies[intent]
