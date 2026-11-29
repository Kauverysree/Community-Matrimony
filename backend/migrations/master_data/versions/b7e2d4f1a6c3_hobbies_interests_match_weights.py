"""hobbies, interests, match weight config

Revision ID: b7e2d4f1a6c3
Revises: 04c00db3a877
Create Date: 2026-08-16 00:00:00.000000

"""
import uuid
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b7e2d4f1a6c3'
down_revision: Union[str, None] = '04c00db3a877'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_CATEGORY_ITEMS = [
    "Reading", "Music", "Travel", "Cooking", "Photography", "Movies", "Fitness",
    "Yoga", "Sports", "Cricket", "Badminton", "Dance", "Art", "Technology",
    "Nature", "Volunteering", "Pets", "Gardening", "Writing",
]

_MATCH_WEIGHTS = [
    ("age", "Age Compatibility", 20),
    ("community", "Community", 15),
    ("interests", "Shared Interests", 15),
    ("location", "Location", 10),
    ("education", "Education", 10),
    ("profession", "Profession", 10),
    ("hobbies", "Shared Hobbies", 10),
    ("lifestyle", "Lifestyle", 5),
    ("other", "Other Preferences", 5),
]


def upgrade() -> None:
    hobbies = op.create_table(
        'hobbies',
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('category', sa.String(length=100), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )
    interests = op.create_table(
        'interests_master',
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('category', sa.String(length=100), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )
    match_weights = op.create_table(
        'match_weight_configs',
        sa.Column('factor_code', sa.String(length=50), nullable=False),
        sa.Column('label', sa.String(length=100), nullable=False),
        sa.Column('weight_percent', sa.Integer(), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('factor_code'),
    )

    op.bulk_insert(
        hobbies,
        [{"id": uuid.uuid4(), "name": name, "category": None, "is_active": True} for name in _CATEGORY_ITEMS],
    )
    op.bulk_insert(
        interests,
        [{"id": uuid.uuid4(), "name": name, "category": None, "is_active": True} for name in _CATEGORY_ITEMS],
    )
    op.bulk_insert(
        match_weights,
        [
            {"id": uuid.uuid4(), "factor_code": code, "label": label, "weight_percent": weight, "is_active": True}
            for code, label, weight in _MATCH_WEIGHTS
        ],
    )


def downgrade() -> None:
    op.drop_table('match_weight_configs')
    op.drop_table('interests_master')
    op.drop_table('hobbies')
