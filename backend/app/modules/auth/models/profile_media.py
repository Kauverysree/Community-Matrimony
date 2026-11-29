import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.auth.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

PHOTO_STATUSES = ("pending_review", "approved", "rejected")
ACCESS_REQUEST_KINDS = ("photo", "horoscope")
ACCESS_REQUEST_STATUSES = ("pending", "approved", "declined")


class ProfilePhoto(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One row per gallery photo a member uploads from
    /dashboard/photos-horoscope (up to MAX_GALLERY_PHOTOS — see
    ProfileService.add_my_photo). Distinct from the mandatory verification
    selfie (Profile.selfie_url): a gallery photo is what other members see,
    and only once an admin has approved it (status "approved", reviewed on
    /admin/photo-approval). The primary photo is mirrored onto
    Profile.profile_picture_url so every existing reader of that column
    keeps working."""

    __tablename__ = "profile_photos"

    profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    url: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending_review", index=True)
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)


class ProfileAccessRequest(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A member asking another member for access to their photos or
    horoscope (the "Photo Requests" / "Horoscope Requests" tabs). One open
    row per (requester, target, kind); the target approves or declines."""

    __tablename__ = "profile_access_requests"
    __table_args__ = (
        UniqueConstraint("requester_profile_id", "target_profile_id", "kind", name="uq_access_request_pair_kind"),
    )

    requester_profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    target_profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    kind: Mapped[str] = mapped_column(String(20), nullable=False)  # photo | horoscope
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending", index=True)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class ProfileView(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A member opened another member's profile (GET /profiles/{id}/browse).
    One row per (viewer, viewed) pair — repeat visits bump viewed_at and
    view_count — feeding the dashboard "Visitors" timeline and the
    "Profile Visitors" stat."""

    __tablename__ = "profile_views"
    __table_args__ = (UniqueConstraint("viewer_profile_id", "viewed_profile_id", name="uq_profile_view_pair"),)

    viewer_profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    viewed_profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    viewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    view_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
