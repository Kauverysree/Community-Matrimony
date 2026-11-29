import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.revenue.db import Base, TimestampMixin, UpdatedAtMixin, UUIDPrimaryKeyMixin


class SubscriptionPlan(UUIDPrimaryKeyMixin, TimestampMixin, UpdatedAtMixin, Base):
    __tablename__ = "subscription_plans"

    name: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    duration_days: Mapped[int] = mapped_column(Integer, nullable=False)
    # Populated only if/when a matching plan is created on Razorpay's side
    # (e.g. for recurring UPI-mandate subscriptions). Belongs to whichever
    # Razorpay account minted it — see docs/PAYMENT_MIGRATION.md: this value
    # must NOT be copied across accounts (dev test account -> client live
    # account) and is left null under the current one-time-order Checkout flow.
    razorpay_plan_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    features: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Subscription(UUIDPrimaryKeyMixin, TimestampMixin, UpdatedAtMixin, Base):
    __tablename__ = "subscriptions"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    plan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("subscription_plans.id"), nullable=False)
    razorpay_subscription_id: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    # pending (order created, not yet paid) -> active (payment verified) ->
    # expired (end_date passed) / cancelled. Only the webhook/verify flow in
    # app/api.py may move a row into "active" — never a frontend callback.
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending", index=True)
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    start_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    next_billing_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Payment(UUIDPrimaryKeyMixin, TimestampMixin, UpdatedAtMixin, Base):
    __tablename__ = "payments"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    subscription_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subscriptions.id"), nullable=True
    )
    razorpay_payment_id: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    razorpay_order_id: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    razorpay_subscription_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="INR")
    # created (order placed) -> success / failed. Set only by verified
    # signature checks or verified webhook events, never by client input.
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="created", index=True)
    payment_method: Mapped[str | None] = mapped_column(String(30), nullable=True)
    payment_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    failure_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)


class PaymentEvent(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Webhook delivery log used for idempotency. event_id is a SHA-256 hash
    of the raw webhook request body (see app/services/razorpay_client.py) —
    Razorpay does not guarantee a stable unique event identifier in the
    payload itself, but a retried delivery resends byte-identical JSON, so
    hashing the raw body is a reliable dedup key. The unique constraint is
    what actually enforces "process each event exactly once" under
    concurrent/duplicate deliveries; the `processed` flag is informational."""

    __tablename__ = "payment_events"

    event_id: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    event_type: Mapped[str] = mapped_column(String(50), nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    processed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class Invoice(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "invoices"

    payment_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("payments.id"), nullable=False)
    invoice_number: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    due_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")  # paid, pending, overdue
