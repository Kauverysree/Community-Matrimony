"""profile_views — who viewed whose profile (dashboard "Visitors")

Revision ID: 0014_profile_views
Revises: 0013_profile_media_privacy
Create Date: 2026-09-19

One row per (viewer, viewed) pair; re-visits bump viewed_at / view_count
instead of inserting again, so the visitors timeline shows each member once
with their latest visit. Written by GET /profiles/{id}/browse.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0014_profile_views"
down_revision: Union[str, None] = "0013_profile_media_privacy"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "profile_views",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "viewer_profile_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "viewed_profile_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("viewed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("view_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("viewer_profile_id", "viewed_profile_id", name="uq_profile_view_pair"),
    )
    op.create_index("ix_profile_views_viewed_profile_id", "profile_views", ["viewed_profile_id"])
    op.create_index("ix_profile_views_viewer_profile_id", "profile_views", ["viewer_profile_id"])
    op.create_index("ix_profile_views_viewed_at", "profile_views", ["viewed_at"])


def downgrade() -> None:
    op.drop_index("ix_profile_views_viewed_at", table_name="profile_views")
    op.drop_index("ix_profile_views_viewer_profile_id", table_name="profile_views")
    op.drop_index("ix_profile_views_viewed_profile_id", table_name="profile_views")
    op.drop_table("profile_views")
