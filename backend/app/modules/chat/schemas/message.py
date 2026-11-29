import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.modules.chat.core.config import settings


class MessageCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=settings.message_max_length)
    message_type: str = "text"
    # Client-generated idempotency key: lets the frontend de-dupe a message it
    # already rendered optimistically if the same send is retried after a
    # reconnect (see plan section 13, "prevent duplicate messages").
    client_message_id: str | None = Field(default=None, max_length=100)

    @field_validator("content")
    @classmethod
    def _not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("content must not be blank")
        return value

    @field_validator("message_type")
    @classmethod
    def _supported_type(cls, value: str) -> str:
        if value != "text":
            raise ValueError("Only message_type='text' is supported today")
        return value


class MessageResponse(BaseModel):
    id: uuid.UUID
    conversation_id: uuid.UUID
    sender_id: uuid.UUID
    message_type: str
    content: str
    status: str
    created_at: datetime
    updated_at: datetime
    client_message_id: str | None = None

    model_config = {"from_attributes": True}


class MessagePage(BaseModel):
    messages: list[MessageResponse]
    has_more: bool
