"""Redis-backed fixed-window rate limiting for chat abuse prevention (message
send over REST/WS, typing events). Copied from auth-service's
app/core/rate_limit.py — same fixed-window INCR+EXPIRE approach, same
fail-open-on-Redis-outage behavior (a rate limiter outage must not take chat
down for legitimate users)."""

from dataclasses import dataclass

from redis.asyncio import Redis

from app.modules.chat.core.exceptions import TooManyRequestsException


@dataclass(frozen=True)
class RateLimitRule:
    name: str
    max_attempts: int
    window_seconds: int


# ADJUSTABLE, NOT AGREED WITH PRODUCT: reasonable defaults for a first pass.
MESSAGE_SEND_RATE_LIMIT = RateLimitRule(name="message_send", max_attempts=30, window_seconds=60)
TYPING_EVENT_RATE_LIMIT = RateLimitRule(name="typing_event", max_attempts=60, window_seconds=60)
CONVERSATION_CREATE_RATE_LIMIT = RateLimitRule(name="conversation_create", max_attempts=20, window_seconds=60)


class RateLimiter:
    def __init__(self, redis_client: Redis):
        self.redis_client = redis_client

    def _key(self, rule: RateLimitRule, identifier: str) -> str:
        return f"ratelimit:{rule.name}:{identifier}"

    async def check_and_increment(self, rule: RateLimitRule, identifier: str) -> bool:
        """Returns True if the caller is within budget, False if the limit has
        been exceeded. Fails OPEN (returns True) if Redis is unreachable."""
        key = self._key(rule, identifier)
        try:
            current = await self.redis_client.incr(key)
            if current == 1:
                await self.redis_client.expire(key, rule.window_seconds)
        except Exception:
            return True

        return current <= rule.max_attempts

    async def enforce(self, rule: RateLimitRule, identifier: str) -> None:
        """REST variant: raises HTTP 429 instead of returning a bool."""
        if not await self.check_and_increment(rule, identifier):
            raise TooManyRequestsException(f"Too many {rule.name.replace('_', ' ')} requests. Please slow down.")
