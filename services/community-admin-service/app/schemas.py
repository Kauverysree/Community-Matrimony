import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class CommunityAssignmentCreateRequest(BaseModel):
    admin_id: uuid.UUID
    community: str
    district: str


class CommunityAssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    admin_id: uuid.UUID
    community: str
    district: str
    created_at: datetime
