import time
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import CurrentUser, require_permission
from app.db import get_db
from app.models import Invoice, Payment, Subscription
from app.schemas import (
    InvoiceResponse,
    PaymentCreateRequest,
    PaymentResponse,
    SubscriptionCreateRequest,
    SubscriptionResponse,
)

router = APIRouter(prefix="/api/v1", tags=["Revenue"])


def _generate_invoice_number() -> str:
    return f"INV{str(int(time.time() * 1000))[-10:]}"


@router.post("/subscriptions", response_model=SubscriptionResponse, status_code=status.HTTP_201_CREATED)
async def create_subscription(
    payload: SubscriptionCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:manage"))],
):
    subscription = Subscription(**payload.model_dump())
    session.add(subscription)
    await session.commit()
    await session.refresh(subscription)
    return subscription


@router.get("/subscriptions/{user_id}", response_model=list[SubscriptionResponse])
async def list_subscriptions(
    user_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(Subscription).where(Subscription.user_id == user_id))
    return list(result.scalars().all())


@router.get("/subscriptions", response_model=list[SubscriptionResponse])
async def list_all_subscriptions(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(Subscription))
    return list(result.scalars().all())


@router.get("/payments", response_model=list[PaymentResponse])
async def list_all_payments(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(Payment))
    return list(result.scalars().all())


@router.post("/payments", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
async def record_payment(
    payload: PaymentCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:manage"))],
):
    payment = Payment(**payload.model_dump(), status="success")
    session.add(payment)
    await session.flush()

    invoice = Invoice(
        payment_id=payment.id, invoice_number=_generate_invoice_number(), amount=payment.amount, status="paid",
    )
    session.add(invoice)
    await session.commit()
    await session.refresh(payment)
    return payment


@router.get("/invoices/{payment_id}", response_model=InvoiceResponse)
async def get_invoice(
    payment_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("revenue:read"))],
):
    result = await session.execute(select(Invoice).where(Invoice.payment_id == payment_id))
    return result.scalar_one_or_none()
