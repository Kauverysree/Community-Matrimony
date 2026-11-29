from collections.abc import AsyncGenerator

from redis.asyncio import Redis, from_url

from app.modules.auth.core.config import settings

# Explicit connect/socket timeouts are required here: without them, the
# client falls back to the OS-level TCP timeout (20s+ on Windows) when Redis
# is unreachable, so every caller that's supposed to "fail open" on a Redis
# outage (see app/core/cache.py, app/core/rate_limit.py) instead hangs for
# tens of seconds before the except-block ever runs. A short timeout lets
# those fail-open paths actually fail fast.
redis_client: Redis = from_url(
    settings.redis_url,
    decode_responses=True,
    socket_connect_timeout=1,
    socket_timeout=1,
)


async def get_redis() -> AsyncGenerator[Redis, None]:
    yield redis_client
