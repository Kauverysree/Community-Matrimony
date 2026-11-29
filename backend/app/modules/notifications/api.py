import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.notifications.core import CurrentUser, get_current_user, require_internal_service, require_permission
from app.modules.notifications.db import get_db
from app.modules.notifications.models import Notification, PushDevice
from app.modules.notifications.schemas import (
    DeviceRegisterRequest,
    DeviceResponse,
    DispatchResponse,
    NotificationCreateRequest,
    NotificationResponse,
    OtpDispatchRequest,
    PasswordResetDispatchRequest,
    PushSendRequest,
    UnreadCountResponse,
)
from app.modules.notifications.services.notification_dispatch import NotificationDispatchService
from app.modules.notifications.services.transactional import TransactionalService

router = APIRouter(prefix="/api/v1/notifications", tags=["Notifications"])


@router.post("", response_model=NotificationResponse, status_code=status.HTTP_201_CREATED)
async def send_notification(
    payload: NotificationCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("notifications:manage"))],
):
    # Actual email/SMS/push dispatch is out of scope here — this persists
    # the notification record; a worker process would pick up "pending"
    # rows and update status to "sent"/"failed".
    notification = Notification(**payload.model_dump(), status="pending")
    session.add(notification)
    await session.commit()
    await session.refresh(notification)
    return notification


## --- Self-service endpoints (any signed-in user, scoped to their own id) ---
## Registered ABOVE GET /{recipient_id} below: FastAPI/Starlette matches
## routes in registration order and, once a path *shape* matches, does not
## fall through on a param-validation failure — "/me" would 422 against
## `/{recipient_id}: uuid.UUID` if that route were registered first.


@router.get("/me", response_model=list[NotificationResponse])
async def list_my_notifications(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
    limit: int = 50,
):
    """Backs the bell icon / notifications page — every signed-in user can
    read their own notification history, no special permission required
    (unlike GET /{recipient_id} below, which is the admin/office-staff
    "look up any user's notifications" endpoint)."""
    result = await session.execute(
        select(Notification)
        .where(Notification.recipient_id == uuid.UUID(user.id))
        .order_by(Notification.created_at.desc())
        .limit(min(limit, 200))
    )
    return list(result.scalars().all())


@router.get("/me/unread-count", response_model=UnreadCountResponse)
async def get_my_unread_count(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    """Lightweight endpoint for the top-nav badge's poll (see
    DashboardTopNav.tsx) — avoids pulling the full list every 30s just to
    count it client-side."""
    result = await session.execute(
        select(func.count())
        .select_from(Notification)
        .where(Notification.recipient_id == uuid.UUID(user.id), Notification.read_at.is_(None))
    )
    return UnreadCountResponse(count=result.scalar_one())


@router.post("/me/read-all", status_code=status.HTTP_204_NO_CONTENT)
async def mark_all_my_notifications_read(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    await session.execute(
        update(Notification)
        .where(Notification.recipient_id == uuid.UUID(user.id), Notification.read_at.is_(None))
        .values(read_at=datetime.now(timezone.utc))
    )
    await session.commit()


@router.post("/me/{notification_id}/read", response_model=NotificationResponse)
async def mark_my_notification_read(
    notification_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    result = await session.execute(
        select(Notification).where(
            Notification.id == notification_id, Notification.recipient_id == uuid.UUID(user.id)
        )
    )
    notification = result.scalar_one_or_none()
    if notification is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Notification not found")
    if notification.read_at is None:
        notification.read_at = datetime.now(timezone.utc)
        await session.commit()
        await session.refresh(notification)
    return notification


## --- Admin / office-staff endpoint: look up any user's notifications ---


@router.get("/{recipient_id}", response_model=list[NotificationResponse])
async def list_notifications(
    recipient_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("notifications:read"))],
):
    result = await session.execute(
        select(Notification).where(Notification.recipient_id == recipient_id).order_by(Notification.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("/devices", response_model=DeviceResponse, status_code=status.HTTP_201_CREATED)
async def register_device(
    payload: DeviceRegisterRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    # Keyed by (user_id, device_id) — see app/models.py's PushDevice
    # docstring for why: a subscription can rotate, and device_id (persisted
    # client-side) is what survives that rotation.
    user_id = uuid.UUID(user.id)
    existing = await session.execute(
        select(PushDevice).where(PushDevice.user_id == user_id, PushDevice.device_id == payload.device_id)
    )
    device = existing.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    subscription = payload.subscription.model_dump()
    if device is not None:
        device.subscription = subscription
        device.platform = payload.platform
        device.last_seen = now
    else:
        device = PushDevice(
            user_id=user_id, device_id=payload.device_id, subscription=subscription,
            platform=payload.platform, last_seen=now,
        )
        session.add(device)
    await session.commit()
    await session.refresh(device)
    return device


@router.delete("/devices/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def unregister_device(
    device_id: str,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    # Scoped to the caller's own user_id — a user can only ever unregister
    # their own device, never guess/target someone else's device_id.
    await session.execute(
        delete(PushDevice).where(PushDevice.device_id == device_id, PushDevice.user_id == uuid.UUID(user.id))
    )
    await session.commit()


@router.post("/push", status_code=status.HTTP_202_ACCEPTED)
async def send_push(
    payload: PushSendRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[None, Depends(require_internal_service)],
):
    """Called by other internal backend services (chat-service today) to fan
    a push notification out to every browser/PWA device the recipient has
    registered — never called with an end-user JWT, and never reachable
    without the shared internal-service token (see
    app/core.py::require_internal_service), so an end user cannot use this
    to push notifications to an arbitrary recipient_id of their choosing."""
    result = await NotificationDispatchService(session).dispatch_push(payload)
    return {
        "devices_targeted": result.devices_targeted,
        "devices_sent": result.devices_sent,
        "devices_pruned": result.devices_pruned,
    }


## --- Internal transactional endpoints (called by auth-service) ---


@router.post("/otp", response_model=DispatchResponse, status_code=status.HTTP_202_ACCEPTED)
async def dispatch_otp(
    payload: OtpDispatchRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[None, Depends(require_internal_service)],
):
    """Deliver a one-time code minted by auth-service (email/phone
    verification or OTP login). Internal-token gated like /push: there is
    no signed-in user on this request. The code itself is never persisted
    here — see app/services/transactional.py."""
    result = await TransactionalService(session).send_otp(
        recipient_id=payload.recipient_id,
        channel=payload.channel,
        recipient=payload.recipient,
        code=payload.code,
        purpose=payload.purpose,
        expires_in_minutes=payload.expires_in_minutes,
    )
    return DispatchResponse(
        notification_id=result.notification.id, status=result.notification.status, provider=result.provider,
    )


@router.post("/password-reset", response_model=DispatchResponse, status_code=status.HTTP_202_ACCEPTED)
async def dispatch_password_reset(
    payload: PasswordResetDispatchRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[None, Depends(require_internal_service)],
):
    """Deliver the password-reset link minted by POST /auth/password/forgot."""
    result = await TransactionalService(session).send_password_reset(
        recipient_id=payload.recipient_id,
        email=payload.email,
        reset_url=payload.reset_url,
        expires_in_minutes=payload.expires_in_minutes,
    )
    return DispatchResponse(
        notification_id=result.notification.id, status=result.notification.status, provider=result.provider,
    )
