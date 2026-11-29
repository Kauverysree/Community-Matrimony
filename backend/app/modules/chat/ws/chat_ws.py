import uuid

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from app.modules.chat.core.rate_limit import MESSAGE_SEND_RATE_LIMIT, TYPING_EVENT_RATE_LIMIT, RateLimiter
from app.modules.chat.core import redis as redis_module
from app.modules.chat.core.logging import get_logger
from app.modules.chat.db import session as db_session
from app.modules.chat.repositories.conversation_repository import ConversationRepository
from app.modules.chat.repositories.message_repository import MessageRepository
from app.modules.chat.schemas.events import ChatEvent
from app.modules.chat.schemas.message import MessageCreateRequest
from app.modules.chat.services.chat_service import ChatService
from app.modules.chat.services.events import EventPublisher
from app.modules.chat.services.presence_service import PresenceService
from app.modules.chat.services.typing_service import TypingService
from app.modules.chat.ws.auth import authenticate_websocket
from app.modules.chat.ws.connection_manager import connection_manager

router = APIRouter()
logger = get_logger(__name__)

WS_POLICY_VIOLATION = 1008


def _chat_service(session, redis_client) -> ChatService:
    return ChatService(ConversationRepository(session), MessageRepository(session), EventPublisher(redis_client))


@router.websocket("/ws/chat/{conversation_id}")
async def chat_websocket(websocket: WebSocket, conversation_id: uuid.UUID):
    # Looked up via module attribute (not imported by value) so tests can
    # monkeypatch app.db.session.AsyncSessionLocal / app.core.redis.redis_client
    # to point at an in-memory DB / fakeredis without touching real infra.
    redis_client = redis_module.redis_client

    token = websocket.query_params.get("token")
    try:
        user = authenticate_websocket(token)
    except ValueError as exc:
        logger.info("WebSocket auth rejected: %s", exc)
        await websocket.close(code=WS_POLICY_VIOLATION, reason="Authentication failed")
        return

    requester_id = uuid.UUID(user.id)

    async with db_session.AsyncSessionLocal() as session:
        conversation_repo = ConversationRepository(session)
        conversation = await conversation_repo.get_by_id(conversation_id)
        if conversation is None or not any(p.user_id == requester_id for p in conversation.participants):
            logger.info("WebSocket rejected: user=%s not a participant of conversation=%s", user.id, conversation_id)
            await websocket.close(code=WS_POLICY_VIOLATION, reason="Not a participant in this conversation")
            return
        other_participant_ids = [p.user_id for p in conversation.participants if p.user_id != requester_id]

    await websocket.accept()
    logger.info("WebSocket connected: user=%s conversation=%s", user.id, conversation_id)

    presence = PresenceService(redis_client)
    typing = TypingService(redis_client)
    publisher = EventPublisher(redis_client)
    rate_limiter = RateLimiter(redis_client)

    await connection_manager.connect(user.id, websocket)
    became_online = await presence.connect(user.id)
    if became_online:
        async with db_session.AsyncSessionLocal() as session:
            counterparts = await ConversationRepository(session).get_counterpart_user_ids(requester_id)
        await publisher.publish("presence.online", target_user_ids=counterparts, data={"user_id": user.id})

    try:
        while True:
            try:
                raw = await websocket.receive_json()
            except (WebSocketDisconnect, ValueError):
                break

            try:
                event = ChatEvent.model_validate(raw)
            except ValidationError:
                await websocket.send_json({"event": "error", "data": {"message": "Malformed event"}})
                continue

            await presence.heartbeat(user.id)

            if event.event == "message.send":
                if not await rate_limiter.check_and_increment(MESSAGE_SEND_RATE_LIMIT, user.id):
                    await websocket.send_json({"event": "error", "data": {"message": "Rate limit exceeded"}})
                    continue
                try:
                    payload = MessageCreateRequest.model_validate(event.data)
                except ValidationError as exc:
                    await websocket.send_json({"event": "error", "data": {"message": str(exc)}})
                    continue
                async with db_session.AsyncSessionLocal() as session:
                    message = await _chat_service(session, redis_client).send_message(user, conversation_id, payload)
                    await session.commit()
                # Ack straight back to the sender with the server-assigned id
                # mapped to their client_message_id — recipients get the same
                # message.new event via the Redis relay (app/ws/relay.py).
                await websocket.send_json({"event": "message.new", "data": message.model_dump(mode="json")})

            elif event.event == "typing.start":
                if await rate_limiter.check_and_increment(TYPING_EVENT_RATE_LIMIT, user.id):
                    await typing.start(conversation_id, user.id)
                    await publisher.publish(
                        "typing.start", target_user_ids=other_participant_ids,
                        data={"conversation_id": str(conversation_id), "user_id": user.id},
                    )

            elif event.event == "typing.stop":
                await typing.stop(conversation_id, user.id)
                await publisher.publish(
                    "typing.stop", target_user_ids=other_participant_ids,
                    data={"conversation_id": str(conversation_id), "user_id": user.id},
                )

            elif event.event == "message.read":
                async with db_session.AsyncSessionLocal() as session:
                    receipt = await _chat_service(session, redis_client).mark_read(user, conversation_id)
                    await session.commit()
                # Ack back to the reader so callers (and tests) have a
                # deterministic signal that the read was actually persisted,
                # instead of racing the WS close against the DB commit.
                await websocket.send_json({"event": "message.read", "data": receipt.model_dump(mode="json")})

            else:
                await websocket.send_json({"event": "error", "data": {"message": f"Unknown event: {event.event}"}})

    except Exception:
        logger.exception("Unexpected WebSocket error for user=%s conversation=%s", user.id, conversation_id)
    finally:
        await connection_manager.disconnect(user.id, websocket)
        await typing.stop(conversation_id, user.id)
        became_offline = await presence.disconnect(user.id)
        if became_offline:
            async with db_session.AsyncSessionLocal() as session:
                counterparts = await ConversationRepository(session).get_counterpart_user_ids(requester_id)
            await publisher.publish("presence.offline", target_user_ids=counterparts, data={"user_id": user.id})
        logger.info("WebSocket disconnected: user=%s conversation=%s", user.id, conversation_id)
