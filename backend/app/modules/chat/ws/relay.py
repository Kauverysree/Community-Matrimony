import asyncio
import uuid

from redis.asyncio import Redis

from app.modules.chat.core.logging import get_logger
from app.modules.chat.db import session as db_session
from app.modules.chat.repositories.conversation_repository import ConversationRepository
from app.modules.chat.repositories.message_repository import MessageRepository
from app.modules.chat.services.chat_service import ChatService
from app.modules.chat.services.events import EventPublisher, subscribe
from app.modules.chat.ws.connection_manager import ConnectionManager

logger = get_logger(__name__)


async def relay_redis_events_to_local_sockets(
    pubsub_client: Redis, manager: ConnectionManager, command_client: Redis | None = None
) -> None:
    """One long-running task per chat-service instance (started in
    app/main.py's lifespan). Every instance subscribes to the same Redis
    channel and re-dispatches to whichever target users it happens to hold a
    local WebSocket connection for — this is what makes delivery correct
    when instance A persisted a message but the recipient is connected to
    instance B (plan section 19).

    Takes two Redis clients deliberately: `pubsub_client` has no
    socket_timeout (a SUBSCRIBE connection blocks on read waiting for the
    next message, which can legitimately take minutes — a short timeout
    there would make this loop spend all its time resubscribing instead of
    ever seeing a message). `command_client` is the normal fail-fast client,
    used for the quick PUBLISH in _mark_delivered."""
    command_client = command_client or pubsub_client
    while True:
        try:
            async for envelope in subscribe(pubsub_client):
                delivered_to_any = False
                for target_user_id in envelope.target_user_ids:
                    if not manager.has_local_connection(target_user_id):
                        continue
                    delivered = await manager.send_to_user(
                        target_user_id, {"event": envelope.event, "data": envelope.data}
                    )
                    delivered_to_any = delivered_to_any or delivered

                if delivered_to_any and envelope.event == "message.new":
                    await _mark_delivered(command_client, envelope.data)
        except Exception:
            logger.exception("chat:events relay loop crashed, restarting subscription")
            await asyncio.sleep(1)  # avoid a tight reconnect loop while Redis is unreachable


async def _mark_delivered(redis_client: Redis, message_data: dict) -> None:
    try:
        message_id = uuid.UUID(message_data["id"])
        sender_id = uuid.UUID(message_data["sender_id"])
    except (KeyError, ValueError):
        return

    async with db_session.AsyncSessionLocal() as session:
        service = ChatService(
            ConversationRepository(session), MessageRepository(session), EventPublisher(redis_client)
        )
        await service.mark_delivered_and_notify(message_id, sender_id)
        await session.commit()
