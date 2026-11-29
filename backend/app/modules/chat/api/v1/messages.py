import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.chat.core.config import settings
from app.modules.chat.core.rate_limit import MESSAGE_SEND_RATE_LIMIT, RateLimiter
from app.modules.chat.core.redis import get_redis
from app.modules.chat.core.security import CurrentUser, get_current_user
from app.modules.chat.db.session import get_db
from app.modules.chat.repositories.conversation_repository import ConversationRepository
from app.modules.chat.repositories.message_repository import MessageRepository
from app.modules.chat.schemas.message import MessageCreateRequest, MessagePage, MessageResponse
from app.modules.chat.services.chat_service import ChatService
from app.modules.chat.services.events import EventPublisher

router = APIRouter(prefix="/conversations/{conversation_id}/messages", tags=["Chat Messages"])


def get_chat_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    redis_client=Depends(get_redis),
) -> ChatService:
    return ChatService(ConversationRepository(session), MessageRepository(session), EventPublisher(redis_client))


@router.get("", response_model=MessagePage)
async def list_messages(
    conversation_id: uuid.UUID,
    service: Annotated[ChatService, Depends(get_chat_service)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
    limit: int = Query(default=settings.message_page_size_default, ge=1, le=settings.message_page_size_max),
    before: uuid.UUID | None = None,
):
    messages, has_more = await service.list_messages(user, conversation_id, limit=limit, before_id=before)
    return MessagePage(messages=messages, has_more=has_more)


@router.post("", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def send_message(
    conversation_id: uuid.UUID,
    payload: MessageCreateRequest,
    service: Annotated[ChatService, Depends(get_chat_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
    redis_client=Depends(get_redis),
):
    # REST parity path for non-WS clients (see plan section 4) — shares the
    # exact same persist-then-publish service method the WebSocket handler
    # calls, so both transports guarantee persistence before "sent".
    await RateLimiter(redis_client).enforce(MESSAGE_SEND_RATE_LIMIT, user.id)
    message = await service.send_message(user, conversation_id, payload)
    await session.commit()
    return message
