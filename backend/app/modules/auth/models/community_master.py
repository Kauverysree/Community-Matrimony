import uuid

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.modules.auth.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Community(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Master data: community/caste under a religion. Backs the Community
    dropdown on the Create Community Admin form (and, longer-term, profile
    creation) — the single source of truth instead of a hardcoded frontend
    list."""

    __tablename__ = "communities"

    religion: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)

    sub_communities: Mapped[list["SubCommunity"]] = relationship(
        back_populates="community", cascade="all, delete-orphan", lazy="selectin"
    )


class SubCommunity(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Master data: sub-community under a Community. Backs the dependent Sub
    Community dropdown — only the sub-communities of the selected Community
    are valid choices."""

    __tablename__ = "sub_communities"

    community_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("communities.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)

    community: Mapped["Community"] = relationship(back_populates="sub_communities")
