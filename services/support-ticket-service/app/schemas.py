import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TicketCreateRequest(BaseModel):
    subject: str
    description: str | None = None
    priority: str = "medium"


class TicketUpdateRequest(BaseModel):
    status: str | None = None
    priority: str | None = None
    assigned_to: uuid.UUID | None = None


class TicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    subject: str
    description: str | None
    priority: str
    status: str
    assigned_to: uuid.UUID | None
    resolved_at: datetime | None
    created_at: datetime
