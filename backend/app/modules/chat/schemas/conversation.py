import uuid
from datetime import datetime

from pydantic import BaseModel

from app.modules.chat.schemas.message import MessageResponse


class ConversationCreateRequest(BaseModel):
    recipient_user_id: uuid.UUID


class ConversationResponse(BaseModel):
    id: uuid.UUID
    status: str
    created_at: datetime
    updated_at: datetime
    participant_user_ids: list[uuid.UUID]

    model_config = {"from_attributes": True}


class ConversationListItem(BaseModel):
    id: uuid.UUID
    status: str
    created_at: datetime
    updated_at: datetime
    other_user_id: uuid.UUID
    last_message: MessageResponse | None
    unread_count: int


class ReadReceiptResponse(BaseModel):
    conversation_id: uuid.UUID
    last_read_message_id: uuid.UUID | None
    last_read_at: datetime | None
