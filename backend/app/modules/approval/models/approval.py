import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.approval.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class ApprovalQueue(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks the review status of a bride/groom profile — profile_id points
    into bride-service/groom-service's own database (no FK across services)."""

    __tablename__ = "approval_queues"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    profile_type: Mapped[str] = mapped_column(String(10), nullable=False)  # "bride" | "groom"
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")

    # Which community admin's queue this entry belongs to — mirrors
    # community-admin-service's CommunityAssignment (community + district),
    # resolved at submission time so a scoped admin only sees their own
    # community's pending profiles.
    community: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    assigned_admin_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)

    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(1000), nullable=True)


class ApprovalHistory(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "approval_history"

    approval_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    old_status: Mapped[str] = mapped_column(String(20), nullable=False)
    new_status: Mapped[str] = mapped_column(String(20), nullable=False)
    changed_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
