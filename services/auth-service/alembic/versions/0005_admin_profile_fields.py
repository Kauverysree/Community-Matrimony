"""add admin profile fields to users

Revision ID: 0005_admin_profile_fields
Revises: 0004_profiles
Create Date: 2026-08-11

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0005_admin_profile_fields"
down_revision: Union[str, None] = "0004_profiles"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("full_name", sa.String(150), nullable=True))
    op.add_column("users", sa.Column("username", sa.String(50), nullable=True))
    op.add_column("users", sa.Column("religion", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("sub_community", sa.String(100), nullable=True))
    op.add_column("users", sa.Column("office_code", sa.String(50), nullable=True))
    op.add_column("users", sa.Column("office_name", sa.String(150), nullable=True))
    op.create_index("ix_users_username", "users", ["username"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_users_username", table_name="users")
    op.drop_column("users", "office_name")
    op.drop_column("users", "office_code")
    op.drop_column("users", "sub_community")
    op.drop_column("users", "religion")
    op.drop_column("users", "username")
    op.drop_column("users", "full_name")
