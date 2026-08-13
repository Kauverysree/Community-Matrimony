import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID as PgUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UUIDPrimaryKeyMixin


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
