"""razorpay payment integration: subscription plans, payment events, reshape subscriptions/payments

Revision ID: d3f7a1c9b2e4
Revises: c6bbe64ff977
Create Date: 2026-08-15 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'd3f7a1c9b2e4'
down_revision: Union[str, None] = 'c6bbe64ff977'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- subscription_plans -------------------------------------------------
    op.create_table(
        'subscription_plans',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('name', sa.String(length=50), nullable=False),
        sa.Column('description', sa.String(length=500), nullable=True),
        sa.Column('price', sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column('currency', sa.String(length=3), nullable=False, server_default='INR'),
        sa.Column('duration_days', sa.Integer(), nullable=False),
        sa.Column('razorpay_plan_id', sa.String(length=100), nullable=True),
        sa.Column('features', postgresql.JSON(), nullable=False, server_default='[]'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    # --- payment_events (webhook idempotency) -------------------------------
    op.create_table(
        'payment_events',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('event_id', sa.String(length=64), nullable=False),
        sa.Column('event_type', sa.String(length=50), nullable=False),
        sa.Column('payload', postgresql.JSON(), nullable=False),
        sa.Column('processed', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('event_id', name='uq_payment_events_event_id'),
    )
    op.create_index(op.f('ix_payment_events_event_id'), 'payment_events', ['event_id'], unique=True)

    # --- subscriptions: seed a default plan for any pre-existing rows, then
    # add plan_id NOT NULL FK + the new lifecycle columns ---------------------
    op.execute(
        """
        INSERT INTO subscription_plans (id, name, description, price, currency, duration_days, features, is_active, created_at, updated_at)
        SELECT gen_random_uuid(), 'Legacy', 'Auto-created for pre-existing subscription rows during the Razorpay migration', 0, 'INR', 30, '[]', false, now(), now()
        WHERE EXISTS (SELECT 1 FROM subscriptions)
        """
    )

    op.add_column('subscriptions', sa.Column('plan_id', sa.UUID(), nullable=True))
    op.execute(
        """
        UPDATE subscriptions SET plan_id = (SELECT id FROM subscription_plans WHERE name = 'Legacy' LIMIT 1)
        WHERE plan_id IS NULL
        """
    )
    op.alter_column('subscriptions', 'plan_id', nullable=False)
    op.create_foreign_key('fk_subscriptions_plan_id', 'subscriptions', 'subscription_plans', ['plan_id'], ['id'])

    # A subscription now starts life as "pending" the moment a checkout order
    # is created (see app/api.py::create_checkout) — before the user has paid
    # anything, so there is no start_date yet. Only /payments/verify or the
    # webhook sets it once the payment is confirmed.
    op.alter_column('subscriptions', 'start_date', nullable=True)

    op.add_column('subscriptions', sa.Column('currency', sa.String(length=3), nullable=False, server_default='INR'))
    op.add_column('subscriptions', sa.Column('razorpay_subscription_id', sa.String(length=100), nullable=True))
    op.add_column('subscriptions', sa.Column('next_billing_date', sa.DateTime(timezone=True), nullable=True))
    op.add_column('subscriptions', sa.Column('cancelled_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column(
        'subscriptions',
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index(op.f('ix_subscriptions_razorpay_subscription_id'), 'subscriptions', ['razorpay_subscription_id'])
    op.create_index(op.f('ix_subscriptions_status'), 'subscriptions', ['status'])
    op.create_index(op.f('ix_subscriptions_end_date'), 'subscriptions', ['end_date'])
    op.drop_column('subscriptions', 'plan')
    op.drop_column('subscriptions', 'billing_cycle')

    # --- payments: add user_id + razorpay identifiers + failure/date fields -
    op.add_column('payments', sa.Column('user_id', sa.UUID(), nullable=True))
    op.execute(
        """
        UPDATE payments p SET user_id = s.user_id
        FROM subscriptions s WHERE p.subscription_id = s.id AND p.user_id IS NULL
        """
    )
    op.execute("DELETE FROM payments WHERE user_id IS NULL")
    op.alter_column('payments', 'user_id', nullable=False)
    op.alter_column('payments', 'subscription_id', nullable=True)
    op.create_index(op.f('ix_payments_user_id'), 'payments', ['user_id'])

    op.add_column('payments', sa.Column('currency', sa.String(length=3), nullable=False, server_default='INR'))
    op.add_column('payments', sa.Column('razorpay_payment_id', sa.String(length=100), nullable=True))
    op.add_column('payments', sa.Column('razorpay_order_id', sa.String(length=100), nullable=True))
    op.add_column('payments', sa.Column('razorpay_subscription_id', sa.String(length=100), nullable=True))
    op.add_column('payments', sa.Column('payment_date', sa.DateTime(timezone=True), nullable=True))
    op.add_column('payments', sa.Column('failure_reason', sa.String(length=500), nullable=True))
    op.add_column(
        'payments',
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index(op.f('ix_payments_razorpay_payment_id'), 'payments', ['razorpay_payment_id'])
    op.create_index(op.f('ix_payments_razorpay_order_id'), 'payments', ['razorpay_order_id'])
    op.create_index(op.f('ix_payments_status'), 'payments', ['status'])
    op.alter_column('payments', 'payment_method', nullable=True)


def downgrade() -> None:
    op.execute("UPDATE subscriptions SET start_date = now() WHERE start_date IS NULL")
    op.alter_column('subscriptions', 'start_date', nullable=False)

    op.alter_column('payments', 'payment_method', nullable=False)
    op.drop_index(op.f('ix_payments_status'), table_name='payments')
    op.drop_index(op.f('ix_payments_razorpay_order_id'), table_name='payments')
    op.drop_index(op.f('ix_payments_razorpay_payment_id'), table_name='payments')
    op.drop_column('payments', 'updated_at')
    op.drop_column('payments', 'failure_reason')
    op.drop_column('payments', 'payment_date')
    op.drop_column('payments', 'razorpay_subscription_id')
    op.drop_column('payments', 'razorpay_order_id')
    op.drop_column('payments', 'razorpay_payment_id')
    op.drop_column('payments', 'currency')
    op.drop_index(op.f('ix_payments_user_id'), table_name='payments')
    op.alter_column('payments', 'subscription_id', nullable=False)
    op.drop_column('payments', 'user_id')

    op.add_column('subscriptions', sa.Column('billing_cycle', sa.String(length=10), nullable=True))
    op.add_column('subscriptions', sa.Column('plan', sa.String(length=20), nullable=True))
    op.execute("UPDATE subscriptions SET billing_cycle = 'monthly', plan = 'basic' WHERE plan IS NULL")
    op.alter_column('subscriptions', 'billing_cycle', nullable=False)
    op.alter_column('subscriptions', 'plan', nullable=False)
    op.drop_index(op.f('ix_subscriptions_end_date'), table_name='subscriptions')
    op.drop_index(op.f('ix_subscriptions_status'), table_name='subscriptions')
    op.drop_index(op.f('ix_subscriptions_razorpay_subscription_id'), table_name='subscriptions')
    op.drop_column('subscriptions', 'updated_at')
    op.drop_column('subscriptions', 'cancelled_at')
    op.drop_column('subscriptions', 'next_billing_date')
    op.drop_column('subscriptions', 'razorpay_subscription_id')
    op.drop_column('subscriptions', 'currency')
    op.drop_constraint('fk_subscriptions_plan_id', 'subscriptions', type_='foreignkey')
    op.drop_column('subscriptions', 'plan_id')

    op.drop_index(op.f('ix_payment_events_event_id'), table_name='payment_events')
    op.drop_table('payment_events')
    op.drop_table('subscription_plans')
