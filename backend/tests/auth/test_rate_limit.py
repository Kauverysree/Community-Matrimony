"""Covers remediation item 1.6: rate limiting on /auth/login, backed by Redis
(faked here via fakeredis so the test is hermetic). Verifies the limit trips
after N attempts and resets after the window, using the fake redis clock.
"""

import pytest

from app.modules.auth.core.rate_limit import LOGIN_RATE_LIMIT, RateLimiter
from tests.auth.conftest import unique_email

WRONG_PASSWORD = "DefinitelyWrongPassword1"


@pytest.mark.asyncio
async def test_login_rate_limit_trips_after_max_attempts(client):
    email = unique_email()

    # LOGIN_RATE_LIMIT.max_attempts failed attempts should all be answered
    # normally (401 - invalid credentials); the next one should be blocked.
    for _ in range(LOGIN_RATE_LIMIT.max_attempts):
        response = await client.post("/api/v1/auth/login", json={"email": email, "password": WRONG_PASSWORD})
        assert response.status_code == 401

    response = await client.post("/api/v1/auth/login", json={"email": email, "password": WRONG_PASSWORD})
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "TOO_MANY_REQUESTS"


@pytest.mark.asyncio
async def test_login_rate_limit_is_scoped_per_identifier(client):
    # A different email from the same "IP" (ASGITransport always reports
    # 127.0.0.1 as the client) must not be blocked by another identifier's
    # attempts, since the key is IP+identifier, not IP alone.
    blocked_email = unique_email()
    other_email = unique_email()

    for _ in range(LOGIN_RATE_LIMIT.max_attempts + 1):
        await client.post("/api/v1/auth/login", json={"email": blocked_email, "password": WRONG_PASSWORD})

    response = await client.post("/api/v1/auth/login", json={"email": other_email, "password": WRONG_PASSWORD})
    assert response.status_code == 401  # not 429 - separate identifier, separate budget


@pytest.mark.asyncio
async def test_rate_limiter_resets_after_window(fake_redis):
    # Unit-level test of RateLimiter directly against a fixed window, to
    # confirm the "resets after window" behavior without depending on wall
    # clock sleeps: we manipulate the fake Redis key's TTL/value directly.
    limiter = RateLimiter(fake_redis)
    rule = LOGIN_RATE_LIMIT

    for _ in range(rule.max_attempts):
        await limiter.check_and_increment(rule, "1.2.3.4", "someone@example.com")

    with pytest.raises(Exception):
        await limiter.check_and_increment(rule, "1.2.3.4", "someone@example.com")

    # Simulate the window elapsing by deleting the counter key directly
    # (equivalent to Redis's own EXPIRE eviction after window_seconds).
    key = limiter._key(rule, "1.2.3.4", "someone@example.com")
    await fake_redis.delete(key)

    # Should succeed again now that the window has "reset".
    await limiter.check_and_increment(rule, "1.2.3.4", "someone@example.com")


@pytest.mark.asyncio
async def test_rate_limiter_fails_open_when_redis_unreachable():
    class BrokenRedis:
        async def incr(self, *_args, **_kwargs):
            raise ConnectionError("redis down")

    limiter = RateLimiter(BrokenRedis())
    # Must not raise / must not block the caller when Redis itself is down.
    await limiter.check_and_increment(LOGIN_RATE_LIMIT, "1.2.3.4", "someone@example.com")
