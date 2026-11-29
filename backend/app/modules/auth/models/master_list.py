from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.auth.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class MasterListItem(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Generic flat reference-data row, one table shared across every fixed
    dropdown domain that isn't a community/sub-community (see
    app/models/community_master.py for that one, which needed its own table
    for the two-level FK relationship). `category` picks the domain (e.g.
    "rasi", "nakshatra", "qualification", "district", "occupation", "state");
    `parent` scopes a row to another value in a different category when the
    domain is hierarchical (a district's `parent` is its state name) and is
    NULL for flat domains like rasi/nakshatra/qualification/occupation/state.
    `is_active` lets an admin disable a value (hidden from the public/profile
    dropdowns) without losing history on rows already referencing it by name."""

    __tablename__ = "master_list_items"

    category: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    parent: Mapped[str | None] = mapped_column(String(100), nullable=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
