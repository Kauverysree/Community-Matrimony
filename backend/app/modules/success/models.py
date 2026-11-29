import uuid
from datetime import datetime, timezone

from sqlalchemy import ARRAY, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.success.db import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Match(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "matches"

    bride_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    groom_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="interest")  # interest, engaged, married
    matched_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    engaged_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    married_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SuccessStory(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "success_stories"

    match_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("matches.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    story: Mapped[str | None] = mapped_column(Text, nullable=True)
    bride_testimonial: Mapped[str | None] = mapped_column(Text, nullable=True)
    groom_testimonial: Mapped[str | None] = mapped_column(Text, nullable=True)
    photos: Mapped[list[str]] = mapped_column(ARRAY(String), nullable=False, default=list)
    published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    views: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
