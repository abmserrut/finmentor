from __future__ import annotations

import asyncio
import hashlib
import math
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from uuid import UUID

MINUTE_SECONDS = 60.0
DAY_SECONDS = 86_400.0


def hash_client_ip(client_ip: str | None) -> str:
    """Return a stable SHA-256 digest for a client IP without storing the raw value."""

    normalized = (client_ip or "unknown").strip() or "unknown"
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def rate_limit_key(user_id: UUID | None, client_ip: str | None) -> str:
    """Build a rate limit key from a user id or a hashed anonymous client IP."""

    if user_id is not None:
        return f"user:{user_id}"
    return f"ip:{hash_client_ip(client_ip)}"


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    retry_after_seconds: int = 0


class SlidingWindowRateLimiter:
    """Async-safe sliding minute and day limiter keyed by opaque identity strings."""

    def __init__(
        self,
        per_minute: int,
        per_day: int,
        *,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        if per_minute <= 0 or per_day <= 0:
            raise ValueError("rate limits must be positive")
        self._per_minute = per_minute
        self._per_day = per_day
        self._clock = clock
        self._entries: dict[str, tuple[deque[float], deque[float]]] = {}
        self._lock = asyncio.Lock()

    async def check(self, key: str) -> RateLimitDecision:
        async with self._lock:
            now = self._clock()
            minute_window, day_window = self._entries.get(key, (deque(), deque()))
            minute_cutoff = now - MINUTE_SECONDS
            while minute_window and minute_window[0] <= minute_cutoff:
                minute_window.popleft()
            day_cutoff = now - DAY_SECONDS
            while day_window and day_window[0] <= day_cutoff:
                day_window.popleft()

            waits: list[int] = []
            if len(minute_window) >= self._per_minute:
                waits.append(max(1, math.ceil(MINUTE_SECONDS - (now - minute_window[0]))))
            if len(day_window) >= self._per_day:
                waits.append(max(1, math.ceil(DAY_SECONDS - (now - day_window[0]))))
            if waits:
                self._entries[key] = (minute_window, day_window)
                return RateLimitDecision(allowed=False, retry_after_seconds=max(waits))

            minute_window.append(now)
            day_window.append(now)
            self._entries[key] = (minute_window, day_window)
            return RateLimitDecision(allowed=True)

    async def reset(self) -> None:
        async with self._lock:
            self._entries.clear()


TutorRateLimiter = SlidingWindowRateLimiter
RateLimiter = SlidingWindowRateLimiter
RateLimitResult = RateLimitDecision
