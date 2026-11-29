import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.chat.core.rate_limit import CONVERSATION_CREATE_RATE_LIMIT, RateLimiter
from app.modules.chat.core.redis import get_redis
from app.modules.chat.core.security import CurrentUser, get_current_user
from app.modules.chat.db.session import get_db
from app.modules.chat.repositories.conversation_repository import ConversationRepository
from app.modules.chat.repositories.message_repository import MessageRepository
from app.modules.chat.schemas.conversation import ConversationCreateRequest, ConversationListItem, ConversationResponse, ReadReceiptResponse
from app.modules.chat.services.chat_service import ChatService
from app.modules.chat.services.events import EventPublisher

router = APIRouter(prefix="/conversations", tags=["Chat Conversations"])


def get_chat_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    redis_client=Depends(get_redis),
) -> ChatService:
    return ChatService(ConversationRepository(session), MessageRepository(session), EventPublisher(redis_client))


@router.post("", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    payload: ConversationCreateRequest,
    request: Request,
    service: Annotated[ChatService, Depends(get_chat_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
    redis_client=Depends(get_redis),
):
    await RateLimiter(redis_client).enforce(CONVERSATION_CREATE_RATE_LIMIT, user.id)
    conversation = await service.get_or_create_conversation(user, payload.recipient_user_id)
    await session.commit()
    return conversation


@router.get("", response_model=list[ConversationListItem])
async def list_conversations(
    service: Annotated[ChatService, Depends(get_chat_service)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    return await service.list_conversations(user)


@router.get("/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(
    conversation_id: uuid.UUID,
    service: Annotated[ChatService, Depends(get_chat_service)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    return await service.get_conversation(user, conversation_id)


@router.post("/{conversation_id}/read", response_model=ReadReceiptResponse)
async def mark_conversation_read(
    conversation_id: uuid.UUID,
    service: Annotated[ChatService, Depends(get_chat_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    receipt = await service.mark_read(user, conversation_id)
    await session.commit()
    return receipt
