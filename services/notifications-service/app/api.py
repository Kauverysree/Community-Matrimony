import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import CurrentUser, require_permission
from app.db import get_db
from app.models import Notification
from app.schemas import NotificationCreateRequest, NotificationResponse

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
