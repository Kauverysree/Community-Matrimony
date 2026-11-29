import asyncio
import uuid
from datetime import datetime, timezone

from app.modules.chat.core.exceptions import ForbiddenException, NotFoundException, ValidationException
from app.modules.chat.core.logging import get_logger
from app.modules.chat.core.security import CurrentUser
from app.modules.chat.models.conversation import Conversation
from app.modules.chat.models.message import Message
from app.modules.chat.repositories.conversation_repository import ConversationRepository
from app.modules.chat.repositories.message_repository import MessageRepository
from app.modules.chat.schemas.conversation import ConversationListItem, ConversationResponse, ReadReceiptResponse
from app.modules.chat.schemas.message import MessageCreateRequest, MessageResponse
from app.modules.chat.services.events import EventPublisher
from app.modules.chat.services.notification_client import notification_client

logger = get_logger(__name__)

PUSH_PREVIEW_MAX_LENGTH = 100

# asyncio only holds a *weak* reference to a task created via create_task —
# without something else keeping it alive, it can be garbage-collected
# mid-flight (this is a documented asyncio footgun, not paranoia). This set
# is that "something else": each push task adds itself here and discards
# itself via its done-callback once finished.
_background_push_tasks: set[asyncio.Task] = set()


def _on_push_task_done(task: asyncio.Task) -> None:
    _background_push_tasks.discard(task)
    if not task.cancelled() and (exc := task.exception()) is not None:
        # notification_client already catches httpx errors internally, so
        # reaching here means something unexpected — log it rather than
        # letting asyncio's default "exception was never retrieved" warning
        # be the only trace.
        logger.warning("Background push task failed", exc_info=exc)


def _schedule_push(coro) -> None:
    """Fires a push notification without making the caller (a chat send,
    over REST or WS) wait on it — see notification_client.py's docstring for
    why this must never add latency to message sending."""
    task = asyncio.create_task(coro)
    _background_push_tasks.add(task)
    task.add_done_callback(_on_push_task_done)


def _to_conversation_response(conversation: Conversation) -> ConversationResponse:
    return ConversationResponse(
        id=conversation.id,
        status=conversation.status,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        participant_user_ids=[p.user_id for p in conversation.participants],
    )


def _to_message_response(message: Message, client_message_id: str | None = None) -> MessageResponse:
    return MessageResponse(
        id=message.id,
        conversation_id=message.conversation_id,
        sender_id=message.sender_id,
        message_type=message.message_type,
        content=message.content,
        status=message.status,
        created_at=message.created_at,
        updated_at=message.updated_at,
        client_message_id=client_message_id,
    )


class ChatService:
    """Persist-then-publish orchestration shared by the REST endpoints
    (app/api/v1/*) and the WebSocket handler (app/ws/chat_ws.py) — one code
    path guarantees a message is committed to Postgres *before* the Redis
    event fires, satisfying "must be persisted before considered sent"
    (plan section 6) regardless of which transport the client used."""

    def __init__(
        self,
        conversations: ConversationRepository,
        messages: MessageRepository,
        publisher: EventPublisher,
    ):
        self.conversations = conversations
        self.messages = messages
        self.publisher = publisher

    async def _require_membership(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> Conversation:
        conversation = await self.conversations.get_by_id(conversation_id)
        if conversation is None:
            raise NotFoundException("Conversation not found")
        if not any(p.user_id == user_id for p in conversation.participants):
            raise ForbiddenException("You are not a participant in this conversation")
        return conversation

    async def get_or_create_conversation(self, user: CurrentUser, recipient_user_id: uuid.UUID) -> ConversationResponse:
        requester_id = uuid.UUID(user.id)
        if requester_id == recipient_user_id:
            raise ValidationException("Cannot start a conversation with yourself")

        existing = await self.conversations.find_between(requester_id, recipient_user_id)
        if existing is not None:
            return _to_conversation_response(existing)

        conversation = await self.conversations.create_with_participants(requester_id, recipient_user_id)
        return _to_conversation_response(conversation)

    async def get_conversation(self, user: CurrentUser, conversation_id: uuid.UUID) -> ConversationResponse:
        conversation = await self._require_membership(conversation_id, uuid.UUID(user.id))
        return _to_conversation_response(conversation)

    async def list_conversations(self, user: CurrentUser) -> list[ConversationListItem]:
        requester_id = uuid.UUID(user.id)
        conversations = await self.conversations.list_for_user(requester_id)

        items: list[ConversationListItem] = []
        for conversation in conversations:
            other = next((p for p in conversation.participants if p.user_id != requester_id), None)
            me = next((p for p in conversation.participants if p.user_id == requester_id), None)
            if other is None or me is None:
                continue
            last_message = await self.messages.get_last_message(conversation.id)
            unread_count = await self.messages.count_unread(conversation.id, requester_id, me.last_read_at)
            items.append(
                ConversationListItem(
                    id=conversation.id,
                    status=conversation.status,
                    created_at=conversation.created_at,
                    updated_at=conversation.updated_at,
                    other_user_id=other.user_id,
                    last_message=_to_message_response(last_message) if last_message else None,
                    unread_count=unread_count,
                )
            )
        return items

    async def list_messages(
        self, user: CurrentUser, conversation_id: uuid.UUID, *, limit: int, before_id: uuid.UUID | None
    ) -> tuple[list[MessageResponse], bool]:
        await self._require_membership(conversation_id, uuid.UUID(user.id))
        page, has_more = await self.messages.list_page(conversation_id, limit=limit, before_id=before_id)
        return [_to_message_response(m) for m in page], has_more

    async def send_message(
        self, user: CurrentUser, conversation_id: uuid.UUID, payload: MessageCreateRequest
    ) -> MessageResponse:
        requester_id = uuid.UUID(user.id)
        conversation = await self._require_membership(conversation_id, requester_id)

        message = Message(
            conversation_id=conversation_id,
            sender_id=requester_id,
            message_type=payload.message_type,
            content=payload.content,
            status="sent",
        )
        message = await self.messages.create(message)
        await self.conversations.touch(conversation)

        response = _to_message_response(message, client_message_id=payload.client_message_id)

        recipient_ids = [p.user_id for p in conversation.participants if p.user_id != requester_id]
        await self.publisher.publish(
            "message.new",
            target_user_ids=recipient_ids,
            data=response.model_dump(mode="json"),
        )

        preview = message.content[:PUSH_PREVIEW_MAX_LENGTH]
        for recipient_id in recipient_ids:
            _schedule_push(
                notification_client.send_message_push(
                    recipient_id,
                    preview,
                    sender_id=requester_id,
                    conversation_id=conversation_id,
                    message_id=message.id,
                )
            )

        return response

    async def mark_read(self, user: CurrentUser, conversation_id: uuid.UUID) -> ReadReceiptResponse:
        requester_id = uuid.UUID(user.id)
        conversation = await self._require_membership(conversation_id, requester_id)
        participant = await self.conversations.get_participant(conversation_id, requester_id)

        last_message = await self.messages.get_last_message(conversation_id)
        if last_message is None:
            return ReadReceiptResponse(
                conversation_id=conversation_id,
                last_read_message_id=participant.last_read_message_id,
                last_read_at=participant.last_read_at,
            )

        changed = await self.messages.mark_conversation_read(conversation_id, requester_id, last_message)
        participant = await self.conversations.mark_read(participant, last_message.id)

        if changed:
            sender_ids = [p.user_id for p in conversation.participants if p.user_id != requester_id]
            await self.publisher.publish(
                "message.read",
                target_user_ids=sender_ids,
                data={
                    "conversation_id": str(conversation_id),
                    "reader_id": str(requester_id),
                    "read_up_to_message_id": str(last_message.id),
                    "read_at": participant.last_read_at.isoformat() if participant.last_read_at else None,
                },
            )

        return ReadReceiptResponse(
            conversation_id=conversation_id,
            last_read_message_id=participant.last_read_message_id,
            last_read_at=participant.last_read_at,
        )

    async def mark_delivered_and_notify(self, message_id: uuid.UUID, sender_id: uuid.UUID) -> None:
        """Called by the WS relay when a message.new event is actually
        delivered to a locally-connected recipient socket (see
        app/ws/chat_ws.py) — flips sent -> delivered and tells the sender."""
        message = await self.messages.get_by_id(message_id)
        if message is None or message.status != "sent":
            return
        message = await self.messages.mark_delivered(message)
        await self.publisher.publish(
            "message.delivered",
            target_user_ids=[sender_id],
            data={
                "message_id": str(message.id),
                "conversation_id": str(message.conversation_id),
                "delivered_at": datetime.now(timezone.utc).isoformat(),
            },
        )
