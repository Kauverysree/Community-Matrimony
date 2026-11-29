from collections.abc import AsyncGenerator

from redis.asyncio import Redis, from_url

from app.modules.chat.core.config import settings

# Explicit connect/socket timeouts: without them a Redis outage hangs on the
# OS-level TCP timeout instead of failing fast (same rationale as
# auth-service's app/core/redis.py, copied verbatim here). Used for regular
# request/response commands (INCR, SET, GET, PUBLISH) — never for pub/sub
# listening, see redis_pubsub_client below.
redis_client: Redis = from_url(
    settings.redis_url,
    decode_responses=True,
    socket_connect_timeout=1,
    socket_timeout=1,
)

# A pub/sub SUBSCRIBE connection blocks on read waiting for the next
# message — that can legitimately be idle for minutes, so it must NOT share
# redis_client's 1s socket_timeout (a subscriber would then raise
# TimeoutError roughly once a second and the relay loop would spend all its
# time resubscribing instead of ever seeing a message). No socket_timeout
# here at all; socket_connect_timeout still applies so a dead Redis host is
# still detected quickly at connection time.
redis_pubsub_client: Redis = from_url(
    settings.redis_url,
    decode_responses=True,
    socket_connect_timeout=1,
    socket_keepalive=True,
)


async def get_redis() -> AsyncGenerator[Redis, None]:
    yield redis_client
