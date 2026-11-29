"""link profiles to a login user account (profile.user_id)

Revision ID: 0008_profile_user_link
Revises: 0007_master_lists
Create Date: 2026-08-12

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = "0008_profile_user_link"
down_revision: Union[str, None] = "0007_master_lists"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Nullable: existing profiles created before this column existed have no
    # login account and stay that way (a super_admin can't retroactively
    # invent a password for them). Unique: a profile's own login is exactly
    # one user account, never shared.
    op.add_column("profiles", sa.Column("user_id", UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_profiles_user_id_users", "profiles", "users", ["user_id"], ["id"], ondelete="SET NULL"
    )
    op.create_index("ix_profiles_user_id", "profiles", ["user_id"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_profiles_user_id", table_name="profiles")
    op.drop_constraint("fk_profiles_user_id_users", "profiles", type_="foreignkey")
    op.drop_column("profiles", "user_id")
