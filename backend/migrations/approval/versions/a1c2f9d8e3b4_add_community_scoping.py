"""add community scoping to approval_queues

Revision ID: a1c2f9d8e3b4
Revises: 68b8c652760b
Create Date: 2026-08-13 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1c2f9d8e3b4'
down_revision: Union[str, None] = '68b8c652760b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('approval_queues', sa.Column('community', sa.String(length=100), nullable=True))
    op.add_column('approval_queues', sa.Column('district', sa.String(length=100), nullable=True))
    op.add_column('approval_queues', sa.Column('assigned_admin_id', sa.UUID(), nullable=True))
    op.create_index(op.f('ix_approval_queues_community'), 'approval_queues', ['community'], unique=False)
    op.create_index(op.f('ix_approval_queues_district'), 'approval_queues', ['district'], unique=False)
    op.create_index(op.f('ix_approval_queues_assigned_admin_id'), 'approval_queues', ['assigned_admin_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_approval_queues_assigned_admin_id'), table_name='approval_queues')
    op.drop_index(op.f('ix_approval_queues_district'), table_name='approval_queues')
    op.drop_index(op.f('ix_approval_queues_community'), table_name='approval_queues')
    op.drop_column('approval_queues', 'assigned_admin_id')
    op.drop_column('approval_queues', 'district')
    op.drop_column('approval_queues', 'community')
