import uuid

from redis.asyncio import Redis

from app.modules.chat.core.config import settings
from app.modules.chat.core.logging import get_logger

logger = get_logger(__name__)

_ONLINE_KEY = "chat:presence:online:{user_id}"


class PresenceService:
    """Tracks online/offline state per user (not per connection) in Redis, so
    it's correct across multiple tabs/devices and multiple chat-service
    instances (plan sections 9 and 19). A user is "online" while their
    connection-count key is > 0. The key also carries a TTL as a safety net:
    if a process crashes without running its disconnect handler, the key
    expires instead of leaving the user stuck "online" forever; each active
    connection refreshes the TTL periodically (see app/ws/chat_ws.py's
    heartbeat loop)."""

    def __init__(self, redis_client: Redis):
        self.redis_client = redis_client

    def _key(self, user_id: uuid.UUID | str) -> str:
        return _ONLINE_KEY.format(user_id=user_id)

    async def connect(self, user_id: uuid.UUID | str) -> bool:
        """Returns True if this is the user's first active connection
        (anywhere) — the caller should publish presence.online only then."""
        key = self._key(user_id)
        try:
            count = await self.redis_client.incr(key)
            await self.redis_client.expire(key, settings.presence_ttl_seconds)
            return count == 1
        except Exception:
            logger.warning("Redis presence connect failed for user=%s", user_id, exc_info=True)
            return False

    async def disconnect(self, user_id: uuid.UUID | str) -> bool:
        """Returns True if the user has no more active connections anywhere —
        the caller should publish presence.offline only then."""
        key = self._key(user_id)
        try:
            count = await self.redis_client.decr(key)
            if count <= 0:
                await self.redis_client.delete(key)
                return True
            return False
        except Exception:
            logger.warning("Redis presence disconnect failed for user=%s", user_id, exc_info=True)
            return False

    async def heartbeat(self, user_id: uuid.UUID | str) -> None:
        try:
            await self.redis_client.expire(self._key(user_id), settings.presence_ttl_seconds)
        except Exception:
            logger.warning("Redis presence heartbeat failed for user=%s", user_id, exc_info=True)

    async def is_online(self, user_id: uuid.UUID | str) -> bool:
        try:
            return await self.redis_client.exists(self._key(user_id)) > 0
        except Exception:
            return False
