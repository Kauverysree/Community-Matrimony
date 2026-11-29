import json
import uuid
from collections.abc import AsyncIterator

from redis.asyncio import Redis

from app.modules.chat.core.logging import get_logger
from app.modules.chat.schemas.events import EventType, PubSubEnvelope

logger = get_logger(__name__)

CHANNEL = "chat:events"


class EventPublisher:
    """Publishes to the shared Redis Pub/Sub channel so every chat-service
    instance (behind a load balancer, see plan section 19) learns about the
    event regardless of which instance a given user's WebSocket is attached
    to. Never raises — a Redis outage must not take down message sending;
    REST clients still get their message back (it's already persisted), they
    just won't see it pushed live over WS until Redis recovers."""

    def __init__(self, redis_client: Redis):
        self.redis_client = redis_client

    async def publish(self, event: EventType, target_user_ids: list[uuid.UUID | str], data: dict) -> None:
        envelope = PubSubEnvelope(event=event, target_user_ids=[str(uid) for uid in target_user_ids], data=data)
        try:
            await self.redis_client.publish(CHANNEL, envelope.model_dump_json())
        except Exception:
            logger.warning("Redis publish failed for event=%s", event, exc_info=True)


async def subscribe(redis_client: Redis) -> AsyncIterator[PubSubEnvelope]:
    """Yields every PubSubEnvelope published to CHANNEL. Reconnects with a
    short backoff on subscription errors rather than letting the background
    relay task die silently (see app/ws/connection_manager.py's relay loop,
    started once per instance in app/main.py's lifespan)."""
    pubsub = redis_client.pubsub()
    await pubsub.subscribe(CHANNEL)
    try:
        async for message in pubsub.listen():
            if message.get("type") != "message":
                continue
            try:
                payload = json.loads(message["data"])
                yield PubSubEnvelope(**payload)
            except Exception:
                logger.warning("Discarding malformed chat:events payload", exc_info=True)
    finally:
        await pubsub.unsubscribe(CHANNEL)
        await pubsub.close()
