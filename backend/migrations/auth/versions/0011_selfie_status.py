"""add tri-state selfie_status (pending_review/approved/rejected) to profiles

Revision ID: 0011_selfie_status
Revises: 0010_selfie_verification
Create Date: 2026-08-19

is_selfie_verified was only ever True/False, so there was no way to
distinguish "never reviewed" from "reviewed and rejected" — a rejected
selfie looked identical to one still awaiting review. selfie_status adds
the explicit third state; is_selfie_verified is kept in sync (True only
when selfie_status == "approved") rather than removed, since existing code
already reads it.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0011_selfie_status"
down_revision: Union[str, None] = "0010_selfie_verification"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "profiles",
        sa.Column("selfie_status", sa.String(length=20), nullable=False, server_default="pending_review"),
    )
    op.alter_column("profiles", "selfie_status", server_default=None)
    # Backfill: anything already approved keeps that status; everything else
    # (including profiles with no selfie at all) starts at the column's
    # default of "pending_review" — there is no way to retroactively know
    # which un-verified rows were actually rejected vs. simply never reviewed.
    op.execute("UPDATE profiles SET selfie_status = 'approved' WHERE is_selfie_verified = true")


def downgrade() -> None:
    op.drop_column("profiles", "selfie_status")
