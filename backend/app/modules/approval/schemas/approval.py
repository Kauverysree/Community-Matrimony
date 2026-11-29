import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ApprovalCreateRequest(BaseModel):
    profile_id: uuid.UUID
    profile_type: str
    community: str | None = None
    district: str | None = None


class ApprovalDecisionRequest(BaseModel):
    notes: str | None = None
    rejection_reason: str | None = None


class ApprovalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_id: uuid.UUID
    profile_type: str
    status: str
    community: str | None
    district: str | None
    assigned_admin_id: uuid.UUID | None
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
