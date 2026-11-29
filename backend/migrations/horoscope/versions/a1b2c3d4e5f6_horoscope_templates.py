"""horoscope_templates + horoscope_template_audit

Revision ID: a1b2c3d4e5f6
Revises: edb44be98844
Create Date: 2026-08-25

"""
import uuid
from datetime import datetime, timezone
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, None] = "edb44be98844"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DEFAULT_TEMPLATE_ID = uuid.UUID("708cb37b-08e4-449c-a661-f564d7b81b8b")

DEFAULT_CONFIG = {
    "title": "Community Matrimony",
    "subtitle": "Horoscope Chart",
    "contactLine": "Chennai, Tamil Nadu, India · +91 90000 00000 · support@communitymatrimony.com",
    "logoUrl": None,
    "colors": {"primary": "#6b2f38", "accent": "#c2707a", "border": "#a85862", "panelBg": "#fdf2f4"},
    "fontFamily": "display",
    "fieldLabels": {
        "name": "Name", "gender": "Gender", "dob": "Date of Birth", "birthTime": "Time of Birth",
        "birthPlace": "Place", "star": "Star / Pada", "rasi": "Rasi", "lagnam": "Lagna", "gothram": "Gothram",
    },
    "sectionVisibility": {
        "showBirthTime": True, "showBirthPlace": True, "showLagnam": True, "showGothram": True,
        "showHoroscopePdfLink": True,
    },
    "footerText": None,
}


def upgrade() -> None:
    op.create_table(
        "horoscope_templates",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("template_code", sa.String(length=50), nullable=False),
        sa.Column("label", sa.String(length=100), nullable=False),
        sa.Column("config", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_by", sa.UUID(), nullable=True),
        sa.Column("updated_by", sa.UUID(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("template_code"),
    )
    op.create_table(
        "horoscope_template_audit",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("actor_user_id", sa.UUID(), nullable=True),
        sa.Column("action", sa.String(length=20), nullable=False),
        sa.Column("target_id", sa.UUID(), nullable=False),
        sa.Column("diff", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_horoscope_template_audit_actor_user_id"), "horoscope_template_audit", ["actor_user_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_horoscope_template_audit_target_id"), "horoscope_template_audit", ["target_id"], unique=False,
    )

    horoscope_templates = sa.table(
        "horoscope_templates",
        sa.column("id", sa.UUID()),
        sa.column("template_code", sa.String()),
        sa.column("label", sa.String()),
        sa.column("config", postgresql.JSONB()),
        sa.column("is_default", sa.Boolean()),
        sa.column("is_active", sa.Boolean()),
        sa.column("created_at", sa.DateTime(timezone=True)),
        sa.column("updated_at", sa.DateTime(timezone=True)),
    )
    now = datetime.now(timezone.utc)
    op.bulk_insert(
        horoscope_templates,
        [
            {
                "id": DEFAULT_TEMPLATE_ID,
                "template_code": "default",
                "label": "Default Template",
                "config": DEFAULT_CONFIG,
                "is_default": True,
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        ],
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_horoscope_template_audit_target_id"), table_name="horoscope_template_audit")
    op.drop_index(op.f("ix_horoscope_template_audit_actor_user_id"), table_name="horoscope_template_audit")
    op.drop_table("horoscope_template_audit")
    op.drop_table("horoscope_templates")
