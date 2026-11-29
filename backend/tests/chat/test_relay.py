"""Direct, single-event-loop tests of the Redis relay (app/ws/relay.py) and
ConnectionManager fan-out — the piece that makes multi-instance delivery
work (plan section 19). See tests/test_websocket.py for why real
cross-connection delivery isn't exercised through two live TestClient
sockets (a test-harness limitation, not a production one): here we drive
the same relay coroutine that production uses, against fakeredis, with a
lightweight fake WebSocket standing in for a real connection.
"""

import asyncio
import uuid

import pytest

import app.modules.chat.db.session as db_session_module
from app.modules.chat.repositories.conversation_repository import ConversationRepository
from app.modules.chat.repositories.message_repository import MessageRepository
from app.modules.chat.services.chat_service import ChatService
from app.modules.chat.services.events import EventPublisher
from app.modules.chat.ws.connection_manager import ConnectionManager
from app.modules.chat.ws.relay import relay_redis_events_to_local_sockets


class FakeWebSocket:
    def __init__(self):
        self.sent: list[dict] = []

    async def send_json(self, payload: dict) -> None:
        self.sent.append(payload)


@pytest.mark.asyncio
async def test_relay_delivers_message_new_and_marks_delivered(session_factory, fake_redis, monkeypatch):
    monkeypatch.setattr(db_session_module, "AsyncSessionLocal", session_factory)

    sender_id = uuid.uuid4()
    recipient_id = uuid.uuid4()

    async with session_factory() as session:
        conversations = ConversationRepository(session)
        messages = MessageRepository(session)
        service = ChatService(conversations, messages, EventPublisher(fake_redis))
        conversation = await conversations.create_with_participants(sender_id, recipient_id)
        await session.commit()

    manager = ConnectionManager()
    recipient_socket = FakeWebSocket()
    await manager.connect(recipient_id, recipient_socket)

    relay_task = asyncio.create_task(relay_redis_events_to_local_sockets(fake_redis, manager))
    try:
        async with session_factory() as session:
            service = ChatService(
                ConversationRepository(session), MessageRepository(session), EventPublisher(fake_redis)
            )
            from app.modules.chat.schemas.message import MessageCreateRequest
            from app.modules.chat.core.security import CurrentUser

            sent = await service.send_message(
                CurrentUser(id=str(sender_id)), conversation.id, MessageCreateRequest(content="hi via relay")
            )
            await session.commit()

        for _ in range(50):
            if recipient_socket.sent:
                break
            await asyncio.sleep(0.02)

        assert len(recipient_socket.sent) == 1
        assert recipient_socket.sent[0]["event"] == "message.new"
        assert recipient_socket.sent[0]["data"]["content"] == "hi via relay"

        # The relay should have flipped the message to "delivered" (this
        # happens in the same relay iteration, right after the send, but
        # asynchronously relative to this test coroutine — poll for it). A
        # single long-lived session with expire_all() between polls, rather
        # than a fresh session per poll: SQLAlchemy's async sqlite session
        # otherwise appears to snapshot at BEGIN and can miss a commit made
        # by a concurrently-scheduled task on the same StaticPool connection.
        persisted_status = None
        async with session_factory() as poll_session:
            for _ in range(50):
                poll_session.expire_all()
                persisted_status = (await MessageRepository(poll_session).get_by_id(sent.id)).status
                if persisted_status in ("delivered", "read"):
                    break
                await asyncio.sleep(0.02)
        assert persisted_status in ("delivered", "read")
    finally:
        relay_task.cancel()
        try:
            await relay_task
        except asyncio.CancelledError:
            pass


@pytest.mark.asyncio
async def test_relay_ignores_events_with_no_local_target(fake_redis):
    manager = ConnectionManager()
    relay_task = asyncio.create_task(relay_redis_events_to_local_sockets(fake_redis, manager))
    try:
        publisher = EventPublisher(fake_redis)
        await publisher.publish("typing.start", target_user_ids=[uuid.uuid4()], data={"conversation_id": "x"})
        await asyncio.sleep(0.05)
        # No assertion needed beyond "did not raise" — nothing was locally
        # connected, so the relay should silently skip the event.
    finally:
        relay_task.cancel()
        try:
            await relay_task
        except asyncio.CancelledError:
            pass


@pytest.mark.asyncio
async def test_connection_manager_fans_out_to_all_of_a_users_sockets():
    """Multi-tab/multi-device: one user, two sockets — both get the event."""
    manager = ConnectionManager()
    user_id = uuid.uuid4()
    socket_1, socket_2 = FakeWebSocket(), FakeWebSocket()
    await manager.connect(user_id, socket_1)
    await manager.connect(user_id, socket_2)

    delivered = await manager.send_to_user(user_id, {"event": "presence.online", "data": {}})

    assert delivered is True
    assert len(socket_1.sent) == 1
    assert len(socket_2.sent) == 1
