import uuid

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.bride.db.base import Base, UUIDPrimaryKeyMixin


class ProfileHobby(UUIDPrimaryKeyMixin, Base):
    """One selected hobby for a profile. hobby_id references Hobby.id in
    master-data-service — no cross-DB FK (each service owns its own
    database), validated via HTTP at write time instead (see
    app/services/master_data_client.py). hobby_name is a denormalized
    snapshot so listing/matching never needs a round-trip per read."""

    __tablename__ = "profile_hobbies"
    __table_args__ = (UniqueConstraint("profile_id", "hobby_id", name="uq_profile_hobby"),)

    profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bride_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    hobby_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    hobby_name: Mapped[str] = mapped_column(String(100), nullable=False)


class ProfileInterest(UUIDPrimaryKeyMixin, Base):
    """Same shape as ProfileHobby but for master-data-service's Interest
    category — kept as a separate table since the spec treats hobbies and
    interests as distinct admin-managed categories."""

    __tablename__ = "profile_interests"
    __table_args__ = (UniqueConstraint("profile_id", "interest_id", name="uq_profile_interest"),)

    profile_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("bride_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    interest_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    interest_name: Mapped[str] = mapped_column(String(100), nullable=False)
