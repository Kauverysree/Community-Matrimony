"""add birth_time/birth_place/lagnam to profiles for Horoscope Preview

Revision ID: 0012_horoscope_birth_details
Revises: 0011_selfie_status
Create Date: 2026-08-25

The Horoscope Preview template (see Community Matrimony Horoscope Preview
feature) needs a few birth-chart fields that don't exist on `profiles` yet —
rasi/nakshatra/gothram/date_of_birth are already there, but time and place of
birth, and the lagnam (ascendant), are not. All three are optional free text,
self-editable via the existing PATCH /profiles/me (see
ProfileUpdateRequest/ProfileResponse), same as every other profile field.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0012_horoscope_birth_details"
down_revision: Union[str, None] = "0011_selfie_status"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("birth_time", sa.String(length=20), nullable=True))
    op.add_column("profiles", sa.Column("birth_place", sa.String(length=150), nullable=True))
    op.add_column("profiles", sa.Column("lagnam", sa.String(length=50), nullable=True))


def downgrade() -> None:
    op.drop_column("profiles", "lagnam")
    op.drop_column("profiles", "birth_place")
    op.drop_column("profiles", "birth_time")
