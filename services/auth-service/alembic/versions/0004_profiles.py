"""add profiles table

Revision ID: 0004_profiles
Revises: 0003_admin_scope
Create Date: 2026-08-11

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0004_profiles"
down_revision: Union[str, None] = "0003_admin_scope"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "profiles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("profile_code", sa.String(20), nullable=False, unique=True),
        sa.Column("profile_type", sa.String(10), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending_approval"),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("updated_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("community", sa.String(100), nullable=True),
        sa.Column("district", sa.String(100), nullable=True),
        sa.Column("place", sa.String(100), nullable=True),
        # Basic information
        sa.Column("name", sa.String(150), nullable=False),
        sa.Column("date_of_birth", sa.Date(), nullable=True),
        sa.Column("height", sa.String(20), nullable=True),
        sa.Column("weight", sa.String(20), nullable=True),
        sa.Column("marital_status", sa.String(30), nullable=True),
        sa.Column("mother_tongue", sa.String(50), nullable=True),
        sa.Column("religion", sa.String(50), nullable=True),
        sa.Column("caste", sa.String(50), nullable=True),
        sa.Column("sub_caste", sa.String(50), nullable=True),
        sa.Column("gothram", sa.String(50), nullable=True),
        sa.Column("rasi", sa.String(50), nullable=True),
        sa.Column("nakshatra", sa.String(50), nullable=True),
        # Contact
        sa.Column("mobile_number", sa.String(20), nullable=True),
        sa.Column("alternate_mobile", sa.String(20), nullable=True),
        sa.Column("email", sa.String(255), nullable=True),
        sa.Column("address", sa.String(500), nullable=True),
        sa.Column("state", sa.String(100), nullable=True),
        sa.Column("pincode", sa.String(10), nullable=True),
        # Education & career
        sa.Column("highest_qualification", sa.String(150), nullable=True),
        sa.Column("college", sa.String(150), nullable=True),
        sa.Column("university", sa.String(150), nullable=True),
        sa.Column("occupation", sa.String(150), nullable=True),
        sa.Column("company", sa.String(150), nullable=True),
        sa.Column("designation", sa.String(150), nullable=True),
        sa.Column("annual_income", sa.String(50), nullable=True),
        sa.Column("work_location", sa.String(150), nullable=True),
        # Family
        sa.Column("father_name", sa.String(150), nullable=True),
        sa.Column("mother_name", sa.String(150), nullable=True),
        sa.Column("father_occupation", sa.String(150), nullable=True),
        sa.Column("mother_occupation", sa.String(150), nullable=True),
        sa.Column("brothers_count", sa.Integer(), nullable=True),
        sa.Column("sisters_count", sa.Integer(), nullable=True),
        sa.Column("family_type", sa.String(30), nullable=True),
        sa.Column("family_status", sa.String(30), nullable=True),
        sa.Column("native_place", sa.String(150), nullable=True),
        # Partner preference
        sa.Column("partner_age_range", sa.String(20), nullable=True),
        sa.Column("partner_height", sa.String(30), nullable=True),
        sa.Column("partner_education", sa.String(150), nullable=True),
        sa.Column("partner_occupation", sa.String(150), nullable=True),
        sa.Column("partner_community", sa.String(50), nullable=True),
        sa.Column("partner_religion", sa.String(50), nullable=True),
        sa.Column("partner_marital_status", sa.String(30), nullable=True),
        sa.Column("partner_country", sa.String(100), nullable=True),
        sa.Column("partner_state", sa.String(100), nullable=True),
        # Uploads (URL/path references only — no file-storage subsystem exists yet)
        sa.Column("profile_picture_url", sa.String(500), nullable=True),
        sa.Column("cover_photo_url", sa.String(500), nullable=True),
        sa.Column("biodata_pdf_url", sa.String(500), nullable=True),
        sa.Column("horoscope_pdf_url", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_profiles_profile_code", "profiles", ["profile_code"])
    op.create_index("ix_profiles_community", "profiles", ["community"])
    op.create_index("ix_profiles_district", "profiles", ["district"])
    op.create_index("ix_profiles_mobile_number", "profiles", ["mobile_number"])
    op.create_index("ix_profiles_email", "profiles", ["email"])


def downgrade() -> None:
    op.drop_table("profiles")
