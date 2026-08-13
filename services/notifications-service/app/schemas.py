import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationCreateRequest(BaseModel):
    recipient_id: uuid.UUID
    type: str
    subject: str | None = None
    message: str


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    recipient_id: uuid.UUID
    type: str
    subject: str | None
    message: str
    status: str
    sent_at: datetime | None
    created_at: datetime
