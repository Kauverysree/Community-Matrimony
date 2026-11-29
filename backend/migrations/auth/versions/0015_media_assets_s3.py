"""media_assets table (S3 media pipeline) + selfie rejection reason

Revision ID: 0015_media_assets_s3
Revises: 0014_profile_views
Create Date: 2026-09-29

media_assets tracks every uploaded media file (direct browser->S3 uploads
and the legacy base64 endpoints alike): the staging object the browser
uploaded, the processed renditions' prefix, the media:// ref written into
the owning column, dimensions, checksum and per-variant sizes.

profiles.selfie_rejection_reason lets an admin tell the member *why* a
verification photo was rejected.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0015_media_assets_s3"
down_revision: Union[str, None] = "0014_profile_views"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Idempotent: app/main.py's startup safety net (ensure_media_schema)
    # may already have created these on a dev box that skipped migrations.
    inspector = sa.inspect(op.get_bind())
    if "media_assets" not in inspector.get_table_names():
        _create_media_assets()
    profile_columns = {c["name"] for c in inspector.get_columns("profiles")}
    if "selfie_rejection_reason" not in profile_columns:
        op.add_column("profiles", sa.Column("selfie_rejection_reason", sa.String(length=300), nullable=True))


def _create_media_assets() -> None:
    op.create_table(
        "media_assets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "profile_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "uploaded_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("purpose", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="uploading"),
        sa.Column("storage_backend", sa.String(length=10), nullable=False),
        sa.Column("staging_key", sa.String(length=500), nullable=True),
        sa.Column("declared_content_type", sa.String(length=100), nullable=True),
        sa.Column("declared_size", sa.BigInteger(), nullable=True),
        sa.Column("storage_prefix", sa.String(length=500), nullable=True),
        sa.Column("ref", sa.String(length=500), nullable=True),
        sa.Column("mime_type", sa.String(length=100), nullable=True),
        sa.Column("width", sa.Integer(), nullable=True),
        sa.Column("height", sa.Integer(), nullable=True),
        sa.Column("bytes_total", sa.BigInteger(), nullable=True),
        sa.Column("sha256", sa.String(length=64), nullable=True),
        sa.Column("variants", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("error", sa.String(length=300), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_media_assets_profile_id", "media_assets", ["profile_id"])
    op.create_index("ix_media_assets_purpose", "media_assets", ["purpose"])
    op.create_index("ix_media_assets_status", "media_assets", ["status"])
    op.create_index("ix_media_assets_ref", "media_assets", ["ref"])
    op.alter_column("media_assets", "status", server_default=None)


def downgrade() -> None:
    op.drop_column("profiles", "selfie_rejection_reason")
    op.drop_index("ix_media_assets_ref", table_name="media_assets")
    op.drop_index("ix_media_assets_status", table_name="media_assets")
    op.drop_index("ix_media_assets_purpose", table_name="media_assets")
    op.drop_index("ix_media_assets_profile_id", table_name="media_assets")
    op.drop_table("media_assets")
