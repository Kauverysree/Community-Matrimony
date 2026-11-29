"""member profile: about/hobbies, privacy controls, last_active_at, gallery photos, access requests

Revision ID: 0013_profile_media_privacy
Revises: 0012_horoscope_birth_details
Create Date: 2026-09-19

Module 02 (Bride/Groom Profile) of the production-readiness plan:
  * profiles.about_me / hobbies — free-text "About" section on /dashboard/my-profile.
  * profiles.show_photos_to / hide_from_community / horoscope_requires_approval —
    the three privacy switches on /dashboard/photos-horoscope, previously
    uncontrolled <Switch> elements with no backing field.
  * profiles.last_active_at — stamped on login / GET /profiles/me, feeds the
    "recently active" ordering on the member dashboard.
  * profile_photos — member gallery uploads (admin-reviewed), distinct from the
    verification selfie.
  * profile_access_requests — photo/horoscope access requests between members.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0013_profile_media_privacy"
down_revision: Union[str, None] = "0012_horoscope_birth_details"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("about_me", sa.Text(), nullable=True))
    op.add_column("profiles", sa.Column("hobbies", sa.String(length=500), nullable=True))
    op.add_column(
        "profiles",
        sa.Column("show_photos_to", sa.String(length=20), nullable=False, server_default="everyone"),
    )
    op.add_column(
        "profiles",
        sa.Column("hide_from_community", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "profiles",
        sa.Column("horoscope_requires_approval", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.add_column("profiles", sa.Column("last_active_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "profile_photos",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "profile_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("url", sa.String(length=500), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending_review"),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "reviewed_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True
        ),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("rejection_reason", sa.String(length=300), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_profile_photos_profile_id", "profile_photos", ["profile_id"])
    op.create_index("ix_profile_photos_status", "profile_photos", ["status"])

    op.create_table(
        "profile_access_requests",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "requester_profile_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "target_profile_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("responded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("requester_profile_id", "target_profile_id", "kind", name="uq_access_request_pair_kind"),
    )
    op.create_index("ix_profile_access_requests_requester_profile_id", "profile_access_requests", ["requester_profile_id"])
    op.create_index("ix_profile_access_requests_target_profile_id", "profile_access_requests", ["target_profile_id"])
    op.create_index("ix_profile_access_requests_status", "profile_access_requests", ["status"])


def downgrade() -> None:
    op.drop_index("ix_profile_access_requests_status", table_name="profile_access_requests")
    op.drop_index("ix_profile_access_requests_target_profile_id", table_name="profile_access_requests")
    op.drop_index("ix_profile_access_requests_requester_profile_id", table_name="profile_access_requests")
    op.drop_table("profile_access_requests")
    op.drop_index("ix_profile_photos_status", table_name="profile_photos")
    op.drop_index("ix_profile_photos_profile_id", table_name="profile_photos")
    op.drop_table("profile_photos")
    op.drop_column("profiles", "last_active_at")
    op.drop_column("profiles", "horoscope_requires_approval")
    op.drop_column("profiles", "hide_from_community")
    op.drop_column("profiles", "show_photos_to")
    op.drop_column("profiles", "hobbies")
    op.drop_column("profiles", "about_me")
