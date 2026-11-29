import uuid
from datetime import datetime

from sqlalchemy import JSON, BigInteger, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.auth.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

MEDIA_PURPOSES = ("selfie", "gallery_photo", "profile_picture", "horoscope")
MEDIA_ASSET_STATUSES = ("uploading", "ready", "failed", "deleted")

# JSONB on Postgres, plain JSON on SQLite (test-suite).
JsonType = JSON().with_variant(JSONB(), "postgresql")


class MediaAsset(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One row per uploaded media file (every selfie capture, gallery photo,
    profile picture and horoscope), whichever path it arrived by — direct
    browser->S3 upload or the legacy base64 JSON endpoints.

    ``ref`` (media://...) is what gets written into the owning column
    (Profile.selfie_url, ProfilePhoto.url, ...); ``storage_prefix`` is where
    the renditions live in the bucket. Rows are never hard-deleted by
    member actions so the selfie history keeps working; deleting a gallery
    photo marks the row "deleted" and removes the objects."""

    __tablename__ = "media_assets"

    profile_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=True, index=True
    )
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    purpose: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="uploading", index=True)
    storage_backend: Mapped[str] = mapped_column(String(10), nullable=False)
    # Where the browser uploads the (already client-compressed) file.
    staging_key: Mapped[str | None] = mapped_column(String(500), nullable=True)
    declared_content_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    declared_size: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    # Final location + metadata once processed.
    storage_prefix: Mapped[str | None] = mapped_column(String(500), nullable=True)
    ref: Mapped[str | None] = mapped_column(String(500), nullable=True, index=True)
    mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    bytes_total: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    variants: Mapped[dict | None] = mapped_column(JsonType, nullable=True)
    error: Mapped[str | None] = mapped_column(String(300), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
