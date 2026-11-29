import uuid

from redis.asyncio import Redis

from app.modules.chat.core.config import settings
from app.modules.chat.core.logging import get_logger

logger = get_logger(__name__)

_TYPING_KEY = "chat:typing:{conversation_id}:{user_id}"


class TypingService:
    """Ephemeral, short-TTL typing state — deliberately never touches
    Postgres (plan section 8: "Typing events should NOT be stored
    permanently"). The TTL itself is the "stop typing" fallback if the
    client's own typing.stop event is lost (tab closed mid-type, network
    drop)."""

    def __init__(self, redis_client: Redis):
        self.redis_client = redis_client

    def _key(self, conversation_id: uuid.UUID, user_id: uuid.UUID | str) -> str:
        return _TYPING_KEY.format(conversation_id=conversation_id, user_id=user_id)

    async def start(self, conversation_id: uuid.UUID, user_id: uuid.UUID | str) -> None:
        try:
            await self.redis_client.set(self._key(conversation_id, user_id), "1", ex=settings.typing_ttl_seconds)
        except Exception:
            logger.warning("Redis typing.start failed", exc_info=True)

    async def stop(self, conversation_id: uuid.UUID, user_id: uuid.UUID | str) -> None:
        try:
            await self.redis_client.delete(self._key(conversation_id, user_id))
        except Exception:
            logger.warning("Redis typing.stop failed", exc_info=True)
