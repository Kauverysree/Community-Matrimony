"""push_devices: token -> subscription (raw Web Push, not FCM)

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-08-21 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = 'c3d4e5f6a7b8'
down_revision: Union[str, None] = 'b2c3d4e5f6a7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_index('ix_push_devices_token', table_name='push_devices')
    op.drop_column('push_devices', 'token')
    op.add_column(
        'push_devices',
        sa.Column('subscription', postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default='{}'),
    )
    op.alter_column('push_devices', 'subscription', server_default=None)


def downgrade() -> None:
    op.drop_column('push_devices', 'subscription')
    op.add_column('push_devices', sa.Column('token', sa.String(length=255), nullable=False, server_default=''))
    op.alter_column('push_devices', 'token', server_default=None)
    op.create_index('ix_push_devices_token', 'push_devices', ['token'], unique=False)
