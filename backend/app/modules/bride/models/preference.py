import uuid

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.bride.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PartnerPreference(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Structured partner-preference criteria for a profile, one row per
    profile. Complements (does not replace) the flat partner_* scalar
    columns already on BrideProfile, which stay for backward compatibility —
    this table is what the matching engine (build plan Phase 2) reads."""

    __tablename__ = "partner_preferences"

    profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bride_profiles.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    age_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    age_max: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height_min: Mapped[str | None] = mapped_column(String(20), nullable=True)
    height_max: Mapped[str | None] = mapped_column(String(20), nullable=True)
    communities: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
    educations: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
    professions: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
    locations: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
    marital_statuses: Mapped[list[str] | None] = mapped_column(ARRAY(String), nullable=True)
    lifestyle: Mapped[str | None] = mapped_column(String(50), nullable=True)
    food_preference: Mapped[str | None] = mapped_column(String(30), nullable=True)
