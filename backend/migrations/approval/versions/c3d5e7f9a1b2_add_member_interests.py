"""add member_interests table

Revision ID: c3d5e7f9a1b2
Revises: a1c2f9d8e3b4
Create Date: 2026-08-18 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c3d5e7f9a1b2"
down_revision: Union[str, None] = "a1c2f9d8e3b4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "member_interests",
        sa.Column("sender_profile_id", sa.UUID(), nullable=False),
        sa.Column("receiver_profile_id", sa.UUID(), nullable=False),
        sa.Column("sender_user_id", sa.UUID(), nullable=False),
        sa.Column("receiver_user_id", sa.UUID(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("sender_profile_id", "receiver_profile_id", name="uq_member_interest_pair"),
    )
    op.create_index(op.f("ix_member_interests_sender_profile_id"), "member_interests", ["sender_profile_id"], unique=False)
    op.create_index(op.f("ix_member_interests_receiver_profile_id"), "member_interests", ["receiver_profile_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_member_interests_receiver_profile_id"), table_name="member_interests")
    op.drop_index(op.f("ix_member_interests_sender_profile_id"), table_name="member_interests")
    op.drop_table("member_interests")
