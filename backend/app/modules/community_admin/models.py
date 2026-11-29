import uuid

from sqlalchemy import String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.community_admin.db import Base, TimestampMixin, UUIDPrimaryKeyMixin


class CommunityAssignment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks which community/district an admin (User Service user_id) is
    scoped to — this is the system of record; the scope embedded in that
    admin's JWT (see auth-service) is stamped from here at login time."""

    __tablename__ = "community_assignments"

    admin_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True, nullable=False)
    community: Mapped[str] = mapped_column(String(100), nullable=False)
    district: Mapped[str] = mapped_column(String(100), nullable=False)
