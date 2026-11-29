import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import ARRAY, JSON, Boolean, DateTime, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.horoscope.db import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Rasi(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "rasi_data"

    rasi_name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    compatibility: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False, default=list)


class Nakshatra(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "nakshatra_data"

    nakshatra_name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    rasi: Mapped[str | None] = mapped_column(String(50), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    lucky_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    lucky_color: Mapped[str | None] = mapped_column(String(30), nullable=True)


class HoroscopeCompatibility(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "horoscope_compatibility"

    bride_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    groom_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    bride_rasi: Mapped[str | None] = mapped_column(String(50), nullable=True)
    groom_rasi: Mapped[str | None] = mapped_column(String(50), nullable=True)
    compatibility_score: Mapped[int] = mapped_column(Integer, nullable=False)
    analysis: Mapped[str | None] = mapped_column(Text, nullable=True)


class HoroscopeTemplate(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Admin-editable horoscope preview template — one row per named
    template (currently just "default"), of which exactly one is
    `is_active` at a time (enforced in app/services.py, not the DB). The
    seeded `is_default=True` row is never overwritten by Save; Reset copies
    its config back onto the active row instead."""

    __tablename__ = "horoscope_templates"

    template_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    config: Mapped[dict[str, Any]] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class HoroscopeTemplateAudit(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Append-only trail of admin template writes — mirrors auth-service's
    AuditLog shape (see services/auth-service/app/models/audit_log.py).
    Never updated or deleted; `created_at` is the event time."""

    __tablename__ = "horoscope_template_audit"

    actor_user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(20), nullable=False)  # update | reset
    target_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    diff: Mapped[dict[str, Any] | None] = mapped_column(JSON().with_variant(JSONB, "postgresql"), nullable=True)
