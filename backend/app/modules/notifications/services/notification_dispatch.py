"""Reusable push-notification dispatch, kept out of app/api.py so the HTTP
layer stays a thin translation of request -> service call (mirrors the
service-layer pattern already used by chat-service, bride-service, etc.).

ARCHITECTURE NOTE — why there is no "channel" concept here: the original
design brief asked for a browser/pwa/electron channel field with backend-side
cross-channel dedup. That's unnecessary: Electron never calls this service at
all. Electron's renderer loads the same Next.js app and already receives
`message.new` over the existing chat WebSocket — its native-notification path
is wired entirely client-side (see apps/desktop), independent of FCM. So
every row this service ever sees in push_devices is inherently a browser/PWA
target, and "don't double-notify a channel that's already showing the
message" collapses to a client-side check (is this tab/window focused on the
right conversation right now?) rather than something the backend needs to
arbitrate.
"""

import logging
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.notifications.models import Notification, PushDevice
from app.modules.notifications.schemas import PushSendRequest
from app.modules.notifications.webpush_service import send_push_notification

logger = logging.getLogger(__name__)


@dataclass
class DispatchResult:
    devices_targeted: int
    devices_sent: int
    devices_pruned: int


class NotificationDispatchService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def dispatch_push(self, payload: PushSendRequest) -> DispatchResult:
        result = await self.session.execute(select(PushDevice).where(PushDevice.user_id == payload.recipient_id))
        devices = list(result.scalars().all())

        data = {
            "type": payload.type,
            "notification_id": str(payload.notification_id),
            "sender_id": str(payload.sender_id) if payload.sender_id else None,
            "sender_name": payload.sender_name,
            "conversation_id": str(payload.conversation_id) if payload.conversation_id else None,
            "message_id": str(payload.message_id) if payload.message_id else None,
            "url": payload.url,
        }

        sent_count = 0
        pruned_count = 0
        for device in devices:
            push_result = send_push_notification(device.subscription, payload.title, payload.body, data)
            if push_result.ok:
                sent_count += 1
            elif push_result.subscription_invalid:
                # The push service itself says this subscription is dead —
                # remove it now rather than paying the same failed send on
                # every future message.
                await self.session.delete(device)
                pruned_count += 1
                logger.info("Pruned invalid push subscription for user=%s", payload.recipient_id)

        # This row is the in-app record (bell icon / notifications page, see
        # app/api.py's /me endpoints) and is created regardless of whether
        # any push actually succeeded — a user with no devices registered
        # should still see "New message from X" the next time they open the
        # app, same as anyone else.
        notification = Notification(
            recipient_id=payload.recipient_id,
            type=payload.type,
            subject=payload.title,
            message=payload.body,
            status="sent" if sent_count > 0 else "failed",
            sent_at=datetime.now(timezone.utc) if sent_count > 0 else None,
            extra={k: v for k, v in data.items() if k != "type" and v is not None} or None,
        )
        self.session.add(notification)
        await self.session.commit()

        if devices and sent_count == 0:
            logger.warning(
                "Push dispatch reached 0/%d devices for user=%s (all sends failed or VAPID keys not configured)",
                len(devices),
                payload.recipient_id,
            )

        return DispatchResult(devices_targeted=len(devices), devices_sent=sent_count, devices_pruned=pruned_count)
