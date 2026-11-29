import uuid
from datetime import datetime

from pydantic import BaseModel, field_validator

from app.modules.auth.schemas.discovery import MatchItem

INTEREST_MESSAGE_MAX_LENGTH = 500
# The one place this text lives — POST /profiles/{id}/interest stores it when
# the member sends no message, and GET /interests/default-message hands the
# exact same string to the UI to pre-fill the Send Interest dialog.
DEFAULT_INTEREST_MESSAGE = (
    "Hi, I came across your profile and felt we could be a good match. I would like to take this "
    "forward — please accept my interest if you feel the same."
)


class InterestSendRequest(BaseModel):
    message: str | None = None

    @field_validator("message")
    @classmethod
    def _trim(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if len(value) > INTEREST_MESSAGE_MAX_LENGTH:
            raise ValueError(f"Message must be at most {INTEREST_MESSAGE_MAX_LENGTH} characters")
        return value or None


class InterestResponse(BaseModel):
    id: uuid.UUID
    sender_profile_id: uuid.UUID
    receiver_profile_id: uuid.UUID
    sender_user_id: uuid.UUID
    receiver_user_id: uuid.UUID
    status: str
    message: str | None = None
    responded_at: datetime | None
    created_at: datetime


class MyInterestItem(InterestResponse):
    """GET /interests/mine — one interest from the caller's point of view,
    with the other member's card (photo follows their privacy switch)."""

    direction: str  # sent | received
    other: MatchItem | None  # None if that profile was since removed/unapproved


class DefaultInterestMessageResponse(BaseModel):
    message: str
    max_length: int
