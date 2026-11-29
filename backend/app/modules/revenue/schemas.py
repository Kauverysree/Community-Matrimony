import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Subscription plans (admin-managed)
# ---------------------------------------------------------------------------
class SubscriptionPlanCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    description: str | None = Field(default=None, max_length=500)
    price: float = Field(gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    duration_days: int = Field(gt=0)
    features: list[str] = Field(default_factory=list)


class SubscriptionPlanUpdateRequest(BaseModel):
    """All fields optional — PATCH semantics. Only supplied fields change."""

    name: str | None = Field(default=None, min_length=1, max_length=50)
    description: str | None = Field(default=None, max_length=500)
    price: float | None = Field(default=None, gt=0)
    duration_days: int | None = Field(default=None, gt=0)
    features: list[str] | None = None


class SubscriptionPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    description: str | None
    price: float
    currency: str
    duration_days: int
    razorpay_plan_id: str | None
    features: list[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Checkout / payment verification — frontend sends plan_id only, never a
# price. The backend resolves the actual charge amount from PostgreSQL.
# ---------------------------------------------------------------------------
class CheckoutRequest(BaseModel):
    plan_id: uuid.UUID


class CheckoutResponse(BaseModel):
    order_id: str
    razorpay_key_id: str
    amount: int  # smallest currency unit (paise for INR) — what Checkout.js expects
    currency: str
    plan_id: uuid.UUID
    plan_name: str
    subscription_id: uuid.UUID
    payment_id: uuid.UUID


class PaymentVerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


# ---------------------------------------------------------------------------
# Subscriptions / payments / invoices
# ---------------------------------------------------------------------------
class SubscriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    plan_id: uuid.UUID
    razorpay_subscription_id: str | None
    status: str
    amount: float
    currency: str
    start_date: datetime | None
    end_date: datetime | None
    next_billing_date: datetime | None
    cancelled_at: datetime | None
    created_at: datetime
    updated_at: datetime


class SubscriptionWithPlanResponse(SubscriptionResponse):
    plan_name: str | None = None


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    subscription_id: uuid.UUID | None
    razorpay_payment_id: str | None
    razorpay_order_id: str | None
    amount: float
    currency: str
    status: str
    payment_method: str | None
    payment_date: datetime | None
    failure_reason: str | None
    created_at: datetime


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    payment_id: uuid.UUID
    invoice_number: str
    amount: float
    due_date: datetime | None
    status: str


class SubscriptionStatusResponse(BaseModel):
    """Cross-service premium-access check response — the shape other
    services (bride-service, groom-service) parse when calling
    GET /api/v1/subscriptions/me/status via their own SubscriptionClient."""

    has_active_subscription: bool
    plan_name: str | None = None
    end_date: datetime | None = None


# ---------------------------------------------------------------------------
# Admin dashboard
# ---------------------------------------------------------------------------
class AdminDashboardStats(BaseModel):
    total_plans: int
    active_plans: int
    active_subscribers: int
    expired_subscribers: int
    successful_payments: int
    failed_payments: int
    total_revenue: float
