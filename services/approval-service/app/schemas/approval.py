import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ApprovalCreateRequest(BaseModel):
    profile_id: uuid.UUID
    profile_type: str


class ApprovalDecisionRequest(BaseModel):
    notes: str | None = None
    rejection_reason: str | None = None


class ApprovalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_id: uuid.UUID
    profile_type: str
    status: str
    reviewed_by: uuid.UUID | None
    reviewed_at: datetime | None
    rejection_reason: str | None
    notes: str | None
    created_at: datetime


class ApprovalHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    old_status: str
    new_status: str
    changed_by: uuid.UUID
    changed_at: datetime
