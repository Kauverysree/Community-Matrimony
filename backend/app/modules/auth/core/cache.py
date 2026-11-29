"""Small Redis-backed read-through cache helper for high-traffic GET endpoints.

Additive/internal-only: this changes nothing about response shape. It stores
the exact same JSON that the endpoint would otherwise compute on every
request, and returns it unchanged on a cache hit. Callers are responsible for
invalidating the relevant key(s) on writes (see `invalidate`).

TTL choice: 30 seconds. These are RBAC roles/permissions and the user list -
data that changes rarely (admin actions) but is read on most authorization
checks / admin-panel loads. A short TTL bounds staleness to a window no
normal user would notice (worst case: a role/permission change or new user
takes up to ~30s to show up for someone who happened to hit a cached read a
moment earlier), while still meaningfully cutting DB load for bursty read
traffic. This is NOT agreed with product - just a reasonable starting point.
Every write path that can affect these two endpoints (role create, permission
create/assign, role assignment, user active/inactive toggle) explicitly
invalidates the relevant cache key(s) synchronously in the same request, so
in the common case staleness is at most the TTL window minus one page and
compare to zero for anyone acting through the app itself (they see their own
write immediately because that request invalidates the cache before it
returns).
"""

import json
from typing import Any

from redis.asyncio import Redis

CACHE_TTL_SECONDS = 30

ROLES_LIST_CACHE_KEY = "cache:rbac:roles:list"
USERS_LIST_CACHE_KEY = "cache:users:list"


async def get_cached(redis_client: Redis, key: str) -> Any | None:
    try:
        raw = await redis_client.get(key)
    except Exception:
        # Fail open: cache unavailable just means we fall back to hitting the DB.
        return None
    if raw is None:
        return None
    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return None


async def set_cached(redis_client: Redis, key: str, value: Any, ttl_seconds: int = CACHE_TTL_SECONDS) -> None:
    try:
        await redis_client.set(key, json.dumps(value), ex=ttl_seconds)
    except Exception:
        # Best-effort cache write; never fail the request over a cache-set error.
        return


async def invalidate(redis_client: Redis, *keys: str) -> None:
    if not keys:
        return
    try:
        await redis_client.delete(*keys)
    except Exception:
        return
