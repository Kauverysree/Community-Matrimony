import uuid

from sqlalchemy import Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.documents.db import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Document(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "documents"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    profile_type: Mapped[str] = mapped_column(String(10), nullable=False)  # "bride" | "groom"
    document_type: Mapped[str] = mapped_column(String(30), nullable=False)  # profile_photo, biodata, horoscope, ...
    file_url: Mapped[str] = mapped_column(String(500), nullable=False)
    file_size: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending_approval")
    uploaded_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)


class StorageQuota(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "storage_quota"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True, nullable=False)
    max_storage_mb: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    used_storage_mb: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
