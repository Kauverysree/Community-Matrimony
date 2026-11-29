import logging
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.revenue.core import CurrentUser, get_current_user, require_permission, settings
from app.modules.revenue.db import get_db
from app.modules.revenue.deps import require_active_subscription
from app.modules.revenue.models import Invoice, Payment, PaymentEvent, Subscription, SubscriptionPlan
from app.modules.revenue.schemas import (
    AdminDashboardStats,
    CheckoutRequest,
    CheckoutResponse,
    InvoiceResponse,
    PaymentResponse,
    PaymentVerifyRequest,
    SubscriptionPlanCreateRequest,
    SubscriptionPlanResponse,
    SubscriptionPlanUpdateRequest,
    SubscriptionResponse,
    SubscriptionStatusResponse,
    SubscriptionWithPlanResponse,
)
from app.modules.revenue.services.razorpay_client import compute_webhook_event_id, get_razorpay_client

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1", tags=["Revenue"])


def _generate_invoice_number() -> str:
    return f"INV{str(int(time.time() * 1000))[-10:]}"


def _rupees_to_paise(amount) -> int:
    return int(round(float(amount) * 100))


# ===========================================================================
# Subscription plans — admin manages, everyone reads the active subset.
# Plans are never hard-deleted (a plan may have historical subscriptions);
# lifecycle is entirely is_active on/off.
# ===========================================================================
@router.post("/plans", response_model=SubscriptionPlanResponse, status_code=status.HTTP_201_CREATED)
async def create_plan(
    payload: SubscriptionPlanCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:manage"))],
):
    plan = SubscriptionPlan(**payload.model_dump())
    session.add(plan)
    await session.commit()
    await session.refresh(plan)
    return plan


@router.get("/plans", response_model=list[SubscriptionPlanResponse])
async def list_all_plans(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    """Admin view — includes inactive plans."""
    result = await session.execute(select(SubscriptionPlan).order_by(SubscriptionPlan.created_at.desc()))
    return list(result.scalars().all())


@router.get("/plans/active", response_model=list[SubscriptionPlanResponse])
async def list_active_plans(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    """What ordinary users see on the subscription page — active plans only."""
    result = await session.execute(
        select(SubscriptionPlan).where(SubscriptionPlan.is_active.is_(True)).order_by(SubscriptionPlan.price)
    )
    return list(result.scalars().all())


@router.patch("/plans/{plan_id}", response_model=SubscriptionPlanResponse)
async def update_plan(
    plan_id: uuid.UUID,
    payload: SubscriptionPlanUpdateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:manage"))],
):
    plan = await session.get(SubscriptionPlan, plan_id)
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(plan, field, value)
    await session.commit()
    await session.refresh(plan)
    return plan


@router.post("/plans/{plan_id}/activate", response_model=SubscriptionPlanResponse)
async def activate_plan(
    plan_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:manage"))],
):
    plan = await session.get(SubscriptionPlan, plan_id)
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    plan.is_active = True
    await session.commit()
    await session.refresh(plan)
    return plan


@router.post("/plans/{plan_id}/deactivate", response_model=SubscriptionPlanResponse)
async def deactivate_plan(
    plan_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:manage"))],
):
    plan = await session.get(SubscriptionPlan, plan_id)
    if plan is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    plan.is_active = False
    await session.commit()
    await session.refresh(plan)
    return plan


# ===========================================================================
# Checkout — frontend sends ONLY plan_id. The charge amount always comes
# from PostgreSQL, never from the request body.
# ===========================================================================
@router.post("/payments/checkout", response_model=CheckoutResponse, status_code=status.HTTP_201_CREATED)
async def create_checkout(
    payload: CheckoutRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    plan = await session.get(SubscriptionPlan, payload.plan_id)
    if plan is None or not plan.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found or inactive")

    user_id = uuid.UUID(user.id)
    amount_paise = _rupees_to_paise(plan.price)

    subscription = Subscription(
        user_id=user_id,
        plan_id=plan.id,
        status="pending",
        amount=plan.price,
        currency=plan.currency,
    )
    session.add(subscription)
    await session.flush()

    payment = Payment(
        user_id=user_id,
        subscription_id=subscription.id,
        amount=plan.price,
        currency=plan.currency,
        status="created",
    )
    session.add(payment)
    await session.flush()

    try:
        order = get_razorpay_client().create_order(
            amount_paise=amount_paise,
            currency=plan.currency,
            receipt=str(payment.id),
            notes={"user_id": str(user_id), "plan_id": str(plan.id), "subscription_id": str(subscription.id)},
        )
    except Exception:
        logger.exception("Razorpay order creation failed for plan %s", plan.id)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Payment gateway error — please try again")

    payment.razorpay_order_id = order["id"]
    await session.commit()

    return CheckoutResponse(
        order_id=order["id"],
        razorpay_key_id=settings.razorpay_key_id,
        amount=amount_paise,
        currency=plan.currency,
        plan_id=plan.id,
        plan_name=plan.name,
        subscription_id=subscription.id,
        payment_id=payment.id,
    )


# ===========================================================================
# Payment verification — the only path that may mark a payment "success" and
# a subscription "active" from a direct user-facing request. Never trusts a
# status string from the browser; always re-derives it from a verified
# Razorpay signature.
# ===========================================================================
@router.post("/payments/verify", response_model=SubscriptionResponse)
async def verify_payment(
    payload: PaymentVerifyRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    result = await session.execute(select(Payment).where(Payment.razorpay_order_id == payload.razorpay_order_id))
    payment = result.scalar_one_or_none()
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found for this order")
    if payment.user_id != uuid.UUID(user.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This payment does not belong to the current user")

    if not get_razorpay_client().verify_payment_signature(
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
    ):
        payment.status = "failed"
        payment.failure_reason = "Signature verification failed"
        await session.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Payment signature verification failed")

    subscription = await session.get(Subscription, payment.subscription_id) if payment.subscription_id else None
    if subscription is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Subscription not found for this payment")

    # Idempotent: a client that retries /verify after a network blip must
    # not double-activate or double-invoice an already-processed payment.
    if payment.status != "success":
        plan = await session.get(SubscriptionPlan, subscription.plan_id)
        now = datetime.now(timezone.utc)

        payment.razorpay_payment_id = payload.razorpay_payment_id
        payment.status = "success"
        payment.payment_date = now
        payment.payment_method = "razorpay"

        subscription.status = "active"
        subscription.start_date = now
        subscription.end_date = now + timedelta(days=plan.duration_days if plan else 0)
        subscription.next_billing_date = subscription.end_date

        session.add(
            Invoice(
                payment_id=payment.id,
                invoice_number=_generate_invoice_number(),
                amount=payment.amount,
                status="paid",
            )
        )
        await session.commit()
        await session.refresh(subscription)

    return subscription


# ===========================================================================
# Razorpay webhook — the source of truth for lifecycle events that don't
# happen inline with a user request (async capture confirmation, subscription
# cancellation from Razorpay's dashboard, etc). Signature-verified and
# idempotent via payment_events.event_id (unique constraint).
# ===========================================================================
@router.post("/payments/razorpay/webhook", status_code=status.HTTP_200_OK)
async def razorpay_webhook(request: Request, session: Annotated[AsyncSession, Depends(get_db)]):
    raw_body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    if not signature or not get_razorpay_client().verify_webhook_signature(raw_body=raw_body, signature=signature):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook signature")

    event_id = compute_webhook_event_id(raw_body)
    existing = await session.execute(select(PaymentEvent).where(PaymentEvent.event_id == event_id))
    if existing.scalar_one_or_none() is not None:
        # Already processed — Razorpay redelivered the same event. Ack 200
        # without touching Payment/Subscription rows again.
        return {"status": "duplicate_ignored"}

    body = await request.json()
    event_type = body.get("event", "unknown")

    event_row = PaymentEvent(event_id=event_id, event_type=event_type, payload=body, processed=False)
    session.add(event_row)
    await session.flush()

    await _process_webhook_event(session, event_type, body)

    event_row.processed = True
    await session.commit()
    return {"status": "processed"}


async def _process_webhook_event(session: AsyncSession, event_type: str, body: dict) -> None:
    payload = body.get("payload", {})

    if event_type in ("payment.captured", "payment.failed"):
        entity = payload.get("payment", {}).get("entity", {})
        razorpay_order_id = entity.get("order_id")
        if not razorpay_order_id:
            return
        result = await session.execute(select(Payment).where(Payment.razorpay_order_id == razorpay_order_id))
        payment = result.scalar_one_or_none()
        if payment is None:
            return

        if event_type == "payment.captured":
            if payment.status != "success":
                payment.razorpay_payment_id = entity.get("id")
                payment.status = "success"
                payment.payment_date = datetime.now(timezone.utc)
                payment.payment_method = entity.get("method")
                if payment.subscription_id:
                    subscription = await session.get(Subscription, payment.subscription_id)
                    if subscription and subscription.status != "active":
                        plan = await session.get(SubscriptionPlan, subscription.plan_id)
                        now = datetime.now(timezone.utc)
                        subscription.status = "active"
                        subscription.start_date = now
                        subscription.end_date = now + timedelta(days=plan.duration_days if plan else 0)
                        subscription.next_billing_date = subscription.end_date
                existing_invoice = await session.execute(select(Invoice).where(Invoice.payment_id == payment.id))
                if existing_invoice.scalar_one_or_none() is None:
                    session.add(
                        Invoice(
                            payment_id=payment.id,
                            invoice_number=_generate_invoice_number(),
                            amount=payment.amount,
                            status="paid",
                        )
                    )
        else:
            payment.status = "failed"
            payment.failure_reason = entity.get("error_description") or "Payment failed"

    elif event_type in (
        "subscription.activated",
        "subscription.cancelled",
        "subscription.completed",
        "subscription.paused",
        "subscription.resumed",
    ):
        entity = payload.get("subscription", {}).get("entity", {})
        razorpay_subscription_id = entity.get("id")
        if not razorpay_subscription_id:
            return
        result = await session.execute(
            select(Subscription).where(Subscription.razorpay_subscription_id == razorpay_subscription_id)
        )
        subscription = result.scalar_one_or_none()
        if subscription is None:
            return

        status_map = {
            "subscription.activated": "active",
            "subscription.resumed": "active",
            "subscription.cancelled": "cancelled",
            "subscription.completed": "expired",
            "subscription.paused": "paused",
        }
        subscription.status = status_map[event_type]
        if event_type == "subscription.cancelled":
            subscription.cancelled_at = datetime.now(timezone.utc)


# ===========================================================================
# Current-user views
# ===========================================================================
@router.get("/subscriptions/me", response_model=SubscriptionResponse | None)
async def get_my_subscription(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    result = await session.execute(
        select(Subscription)
        .where(Subscription.user_id == uuid.UUID(user.id))
        .order_by(Subscription.created_at.desc())
    )
    return result.scalars().first()


@router.get("/subscriptions/me/status", response_model=SubscriptionStatusResponse)
async def get_my_subscription_status(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    """Consumed by other services' SubscriptionClient (see
    services/bride-service/app/services/subscription_client.py) to gate
    premium features without reaching into this service's database
    directly."""
    now = datetime.now(timezone.utc)
    result = await session.execute(
        select(Subscription, SubscriptionPlan.name)
        .join(SubscriptionPlan, SubscriptionPlan.id == Subscription.plan_id)
        .where(
            Subscription.user_id == uuid.UUID(user.id),
            Subscription.status == "active",
            Subscription.end_date.is_not(None),
            Subscription.end_date > now,
        )
        .order_by(Subscription.end_date.desc())
    )
    row = result.first()
    if row is None:
        return SubscriptionStatusResponse(has_active_subscription=False)
    subscription, plan_name = row
    return SubscriptionStatusResponse(has_active_subscription=True, plan_name=plan_name, end_date=subscription.end_date)


@router.get("/payments/me", response_model=list[PaymentResponse])
async def get_my_payments(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    result = await session.execute(
        select(Payment).where(Payment.user_id == uuid.UUID(user.id)).order_by(Payment.created_at.desc())
    )
    return list(result.scalars().all())


@router.get("/premium/check", status_code=status.HTTP_200_OK)
async def premium_check(subscription: Annotated[Subscription, Depends(require_active_subscription)]):
    """Reference/demo endpoint proving require_active_subscription actually
    gates access (returns 403 for a free user, 200 for an active
    subscriber) — see docs/PAYMENT_TESTING.md for the exact test steps."""
    return {"access": "granted", "subscription_id": str(subscription.id), "end_date": subscription.end_date}


# ===========================================================================
# Admin views
# ===========================================================================
@router.get("/subscriptions", response_model=list[SubscriptionWithPlanResponse])
async def list_all_subscriptions(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(
        select(Subscription, SubscriptionPlan.name)
        .join(SubscriptionPlan, SubscriptionPlan.id == Subscription.plan_id)
        .order_by(Subscription.created_at.desc())
    )
    rows = result.all()
    return [
        SubscriptionWithPlanResponse(**SubscriptionResponse.model_validate(sub).model_dump(), plan_name=plan_name)
        for sub, plan_name in rows
    ]


@router.get("/subscriptions/{user_id}", response_model=list[SubscriptionResponse])
async def list_subscriptions_for_user(
    user_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(Subscription).where(Subscription.user_id == user_id))
    return list(result.scalars().all())


@router.get("/payments", response_model=list[PaymentResponse])
async def list_all_payments(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(Payment).order_by(Payment.created_at.desc()))
    return list(result.scalars().all())


@router.get("/invoices/{payment_id}", response_model=InvoiceResponse)
async def get_invoice(
    payment_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(Invoice).where(Invoice.payment_id == payment_id))
    invoice = result.scalar_one_or_none()
    if invoice is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    return invoice


@router.get("/admin/dashboard", response_model=AdminDashboardStats)
async def admin_dashboard(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    now = datetime.now(timezone.utc)

    total_plans = (await session.execute(select(func.count()).select_from(SubscriptionPlan))).scalar_one()
    active_plans = (
        await session.execute(select(func.count()).select_from(SubscriptionPlan).where(SubscriptionPlan.is_active.is_(True)))
    ).scalar_one()
    active_subscribers = (
        await session.execute(
            select(func.count())
            .select_from(Subscription)
            .where(Subscription.status == "active", Subscription.end_date > now)
        )
    ).scalar_one()
    expired_subscribers = (
        await session.execute(
            select(func.count())
            .select_from(Subscription)
            .where(Subscription.status.in_(["active", "expired"]), Subscription.end_date <= now)
        )
    ).scalar_one()
    successful_payments = (
        await session.execute(select(func.count()).select_from(Payment).where(Payment.status == "success"))
    ).scalar_one()
    failed_payments = (
        await session.execute(select(func.count()).select_from(Payment).where(Payment.status == "failed"))
    ).scalar_one()
    total_revenue = (
        await session.execute(select(func.coalesce(func.sum(Payment.amount), 0)).where(Payment.status == "success"))
    ).scalar_one()

    return AdminDashboardStats(
        total_plans=total_plans,
        active_plans=active_plans,
        active_subscribers=active_subscribers,
        expired_subscribers=expired_subscribers,
        successful_payments=successful_payments,
        failed_payments=failed_payments,
        total_revenue=float(total_revenue),
    )
