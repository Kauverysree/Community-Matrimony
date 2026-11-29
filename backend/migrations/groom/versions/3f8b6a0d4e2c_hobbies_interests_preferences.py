"""hobbies, interests, partner preferences

Revision ID: 3f8b6a0d4e2c
Revises: 6931dcd28612
Create Date: 2026-08-16 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3f8b6a0d4e2c'
down_revision: Union[str, None] = '6931dcd28612'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'profile_hobbies',
        sa.Column('profile_id', sa.UUID(), nullable=False),
        sa.Column('hobby_id', sa.UUID(), nullable=False),
        sa.Column('hobby_name', sa.String(length=100), nullable=False),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(['profile_id'], ['groom_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('profile_id', 'hobby_id', name='uq_profile_hobby'),
    )
    op.create_index(op.f('ix_profile_hobbies_profile_id'), 'profile_hobbies', ['profile_id'], unique=False)

    op.create_table(
        'profile_interests',
        sa.Column('profile_id', sa.UUID(), nullable=False),
        sa.Column('interest_id', sa.UUID(), nullable=False),
        sa.Column('interest_name', sa.String(length=100), nullable=False),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(['profile_id'], ['groom_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('profile_id', 'interest_id', name='uq_profile_interest'),
    )
    op.create_index(op.f('ix_profile_interests_profile_id'), 'profile_interests', ['profile_id'], unique=False)

    op.create_table(
        'partner_preferences',
        sa.Column('profile_id', sa.UUID(), nullable=False),
        sa.Column('age_min', sa.Integer(), nullable=True),
        sa.Column('age_max', sa.Integer(), nullable=True),
        sa.Column('height_min', sa.String(length=20), nullable=True),
        sa.Column('height_max', sa.String(length=20), nullable=True),
        sa.Column('communities', sa.ARRAY(sa.String()), nullable=True),
        sa.Column('educations', sa.ARRAY(sa.String()), nullable=True),
        sa.Column('professions', sa.ARRAY(sa.String()), nullable=True),
        sa.Column('locations', sa.ARRAY(sa.String()), nullable=True),
        sa.Column('marital_statuses', sa.ARRAY(sa.String()), nullable=True),
        sa.Column('lifestyle', sa.String(length=50), nullable=True),
        sa.Column('food_preference', sa.String(length=30), nullable=True),
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['profile_id'], ['groom_profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('profile_id'),
    )


def downgrade() -> None:
    op.drop_table('partner_preferences')
    op.drop_index(op.f('ix_profile_interests_profile_id'), table_name='profile_interests')
    op.drop_table('profile_interests')
    op.drop_index(op.f('ix_profile_hobbies_profile_id'), table_name='profile_hobbies')
    op.drop_table('profile_hobbies')
