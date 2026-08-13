"""add master_list_items.is_active and seed occupation/state categories

Revision ID: 0009_master_list_active_and_seed
Revises: 0008_profile_user_link
Create Date: 2026-08-12

"""
import uuid
from datetime import datetime, timezone
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision: str = "0009_master_list_active_and_seed"
down_revision: Union[str, None] = "0008_profile_user_link"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Same six states already offered in the wizard's State dropdown and already
# used as District.parent (see 0007_master_lists.py) — promoted to their own
# "state" category rows so the State dropdown can be DB-backed too.
STATES = ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra"]

# Matches the placeholder list the Occupation admin page used to hardcode
# client-side (apps/web/app/admin/masters/occupation/page.tsx) — moved here
# so it's real, editable master data instead of a frontend constant.
OCCUPATIONS = [
    "Software Engineer", "Doctor", "Chartered Accountant", "Bank Manager", "Government Officer",
    "Business Owner", "Professor", "Lawyer", "Architect", "Data Scientist",
]


def upgrade() -> None:
    op.add_column(
        "master_list_items",
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.alter_column("master_list_items", "is_active", server_default=None)

    table = sa.table(
        "master_list_items",
        sa.column("id", UUID(as_uuid=True)),
        sa.column("category", sa.String),
        sa.column("parent", sa.String),
        sa.column("name", sa.String),
        sa.column("is_active", sa.Boolean),
        sa.column("created_at", sa.DateTime(timezone=True)),
        sa.column("updated_at", sa.DateTime(timezone=True)),
    )

    now = datetime.now(timezone.utc)
    rows = []
    for name in STATES:
        rows.append({"id": uuid.uuid4(), "category": "state", "parent": None, "name": name, "is_active": True, "created_at": now, "updated_at": now})
    for name in OCCUPATIONS:
        rows.append({"id": uuid.uuid4(), "category": "occupation", "parent": None, "name": name, "is_active": True, "created_at": now, "updated_at": now})

    op.bulk_insert(table, rows)


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(sa.text("DELETE FROM master_list_items WHERE category IN ('state', 'occupation')"))
    op.drop_column("master_list_items", "is_active")
