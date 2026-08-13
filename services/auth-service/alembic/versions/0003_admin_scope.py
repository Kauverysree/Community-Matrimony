"""add admin scope columns to users

Revision ID: 0003_admin_scope
Revises: 0002_audit_logs
Create Date: 2026-08-11

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003_admin_scope"
down_revision: Union[str, None] = "0002_audit_logs"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("community", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("district", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("place", sa.String(100), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "place")
    op.drop_column("users", "district")
    op.drop_column("users", "community")
