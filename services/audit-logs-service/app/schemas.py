import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditLogCreateRequest(BaseModel):
    action: str
    user_id: uuid.UUID
    resource_type: str
    resource_id: uuid.UUID | None = None
    changes: dict | None = None


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    action: str
    user_id: uuid.UUID
    resource_type: str
    resource_id: uuid.UUID | None
    changes: dict | None
    created_at: datetime
