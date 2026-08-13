import uuid

from sqlalchemy import ARRAY, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, TimestampMixin, UUIDPrimaryKeyMixin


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
