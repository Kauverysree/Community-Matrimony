import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID as PgUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.master_data.db import Base, UUIDPrimaryKeyMixin


class Religion(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "religions"
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)


class Community(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "communities"
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    religion_id: Mapped[uuid.UUID | None] = mapped_column(PgUUID(as_uuid=True), ForeignKey("religions.id"), nullable=True)


class District(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "districts"
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True)


class Place(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "places"
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    district_id: Mapped[uuid.UUID | None] = mapped_column(PgUUID(as_uuid=True), ForeignKey("districts.id"), nullable=True)


class Occupation(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "occupations"
    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)


class Qualification(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "qualifications"
    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    level: Mapped[str | None] = mapped_column(String(30), nullable=True)  # diploma, bachelor, master, phd


class FamilyType(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "family_types"
    name: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)  # nuclear, joint, extended


class Hobby(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "hobbies"
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Interest(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "interests_master"
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class MatchWeightConfig(UUIDPrimaryKeyMixin, Base):
    """Admin-editable weights used by bride/groom-service's matching engine.
    factor_code values (e.g. "age", "community", "interests") are read by
    that engine at scoring time rather than hardcoded — see build plan Phase 2."""

    __tablename__ = "match_weight_configs"
    factor_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    weight_percent: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
