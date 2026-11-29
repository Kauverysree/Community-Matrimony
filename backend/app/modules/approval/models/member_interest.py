import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.approval.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class MemberInterest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks an interest sent from one bride/groom profile to another —
    profile_id/user_id point into bride-service/groom-service/auth-service's
    own databases (no FK across services, same pattern as ApprovalQueue).
    A profile's full details are only visible to another member once their
    interest is accepted here (see auth-service ProfileService.browse)."""

    __tablename__ = "member_interests"
    __table_args__ = (UniqueConstraint("sender_profile_id", "receiver_profile_id", name="uq_member_interest_pair"),)

    sender_profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    receiver_profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    sender_user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    receiver_user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")  # pending|accepted|declined|withdrawn
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # The sender's note shown to the receiver (max 500 chars, enforced by
    # InterestCreateRequest). auth-service fills in its default text when the
    # member leaves it empty, so this is only NULL on rows created before
    # the column existed.
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
