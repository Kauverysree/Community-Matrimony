import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

INTEREST_MESSAGE_MAX_LENGTH = 500


class InterestCreateRequest(BaseModel):
    sender_profile_id: uuid.UUID
    # Must equal the caller's own JWT subject — checked in the route, so no
    # one can send an interest "as" another member.
    sender_user_id: uuid.UUID
    receiver_profile_id: uuid.UUID
    receiver_user_id: uuid.UUID
    message: str | None = Field(default=None, max_length=INTEREST_MESSAGE_MAX_LENGTH)


class InterestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    sender_profile_id: uuid.UUID
    receiver_profile_id: uuid.UUID
    sender_user_id: uuid.UUID
    receiver_user_id: uuid.UUID
    status: str
    message: str | None = None
    responded_at: datetime | None
    created_at: datetime


class InterestStatusResponse(BaseModel):
    status: str  # "none" | "pending" | "accepted" | "declined" | "withdrawn"
    interest_id: uuid.UUID | None = None
