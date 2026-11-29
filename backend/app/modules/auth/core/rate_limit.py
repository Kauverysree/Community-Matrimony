"""Redis-backed fixed-window rate limiting.

Additive, internal-only mechanism: it does not change any existing request or
response schema. The only externally observable change is that a client which
exceeds the configured attempt budget receives HTTP 429 (TooManyRequestsException,
which already existed in app.core.exceptions and already produces the service's
standard `{"error": {"code": ..., "message": ...}}` envelope via
app_exception_handler) instead of the endpoint's normal response. Clients that
stay under the limit see no behavioral difference at all.

Numeric defaults below are best-effort security hygiene values, NOT agreed with
product/security stakeholders. They are intentionally conservative and should be
revisited before being treated as final.
"""

from dataclasses import dataclass

from redis.asyncio import Redis

from app.modules.auth.core.exceptions import TooManyRequestsException


@dataclass(frozen=True)
class RateLimitRule:
    """A fixed-window limit: `max_attempts` per `window_seconds`."""

    name: str
    max_attempts: int
    window_seconds: int


# ADJUSTABLE, NOT AGREED WITH PRODUCT: these numeric thresholds are reasonable
# defaults chosen for this remediation pass only.
LOGIN_RATE_LIMIT = RateLimitRule(name="login", max_attempts=5, window_seconds=15 * 60)
OTP_SEND_RATE_LIMIT = RateLimitRule(name="otp_send", max_attempts=5, window_seconds=15 * 60)
PASSWORD_FORGOT_RATE_LIMIT = RateLimitRule(name="password_forgot", max_attempts=3, window_seconds=60 * 60)


class RateLimiter:
    """Thin wrapper around a Redis INCR + EXPIRE fixed-window counter.

    Fixed-window (rather than sliding-window/token-bucket) is used deliberately:
    it is a single INCR/EXPIRE round trip, is easy to reason about, and is a
    well-understood, safe-by-default choice for a first rate-limiting pass. It
    can allow up to 2x the nominal rate at window boundaries; that tradeoff is
    acceptable for these low-value abuse targets (login/OTP/forgot-password)
    and can be revisited if precision becomes a requirement.
    """

    def __init__(self, redis_client: Redis):
        self.redis_client = redis_client

    def _key(self, rule: RateLimitRule, ip_address: str | None, identifier: str | None) -> str:
        ip_part = ip_address or "unknown-ip"
        id_part = (identifier or "unknown-id").lower()
        return f"ratelimit:{rule.name}:{ip_part}:{id_part}"

    async def check_and_increment(
        self, rule: RateLimitRule, ip_address: str | None, identifier: str | None
    ) -> None:
        """Raises TooManyRequestsException (HTTP 429) if the caller has exceeded
        `rule.max_attempts` within `rule.window_seconds`, keyed by IP+identifier
        (e.g. IP + email). Fails OPEN if Redis is unreachable: a rate limiter
        outage must never take down login/OTP/password-reset for legitimate
        users, so an inability to count attempts is treated as "not limited"
        rather than "reject everything."
        """
        key = self._key(rule, ip_address, identifier)
        try:
            current = await self.redis_client.incr(key)
            if current == 1:
                await self.redis_client.expire(key, rule.window_seconds)
        except Exception:
            # Redis unavailable: fail open (see docstring). Do not block auth
            # flows because the rate limiter's backing store is down.
            return

        if current > rule.max_attempts:
            raise TooManyRequestsException(
                f"Too many {rule.name.replace('_', ' ')} attempts. Please try again later."
            )
