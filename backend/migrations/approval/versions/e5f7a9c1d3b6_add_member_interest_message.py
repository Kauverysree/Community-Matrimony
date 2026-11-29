"""add message to member_interests

Revision ID: e5f7a9c1d3b6
Revises: c3d5e7f9a1b2
Create Date: 2026-09-28 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e5f7a9c1d3b6"
down_revision: Union[str, None] = "c3d5e7f9a1b2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("member_interests", sa.Column("message", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("member_interests", "message")
