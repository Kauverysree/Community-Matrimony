"""add selfie verification fields to profiles

Revision ID: 0010_selfie_verification
Revises: 0009_master_list_active_and_seed
Create Date: 2026-08-18

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0010_selfie_verification"
down_revision: Union[str, None] = "0009_master_list_active_and_seed"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("selfie_url", sa.String(length=500), nullable=True))
    op.add_column(
        "profiles",
        sa.Column("is_selfie_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.alter_column("profiles", "is_selfie_verified", server_default=None)
    op.add_column("profiles", sa.Column("selfie_verified_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("profiles", sa.Column("selfie_verified_by", sa.UUID(), nullable=True))
    op.create_foreign_key(
        "fk_profiles_selfie_verified_by_users", "profiles", "users", ["selfie_verified_by"], ["id"], ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_profiles_selfie_verified_by_users", "profiles", type_="foreignkey")
    op.drop_column("profiles", "selfie_verified_by")
    op.drop_column("profiles", "selfie_verified_at")
    op.drop_column("profiles", "is_selfie_verified")
    op.drop_column("profiles", "selfie_url")
