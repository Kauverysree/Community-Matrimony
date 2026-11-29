import uuid

import httpx

from app.modules.chat.core.config import settings
from app.modules.chat.core.logging import get_logger

logger = get_logger(__name__)


class NotificationClient:
    """Fire-and-forget trigger to notifications-service after a chat message
    is persisted (see ChatService.send_message, which schedules this via
    asyncio.create_task rather than awaiting it — a push notification must
    never add latency to the message-send response, and an unreachable
    Notification Service must not fail the send: the message is already
    saved and delivered over the WS pub/sub channel by the time this runs)."""

    async def send_message_push(
        self,
        recipient_id: uuid.UUID,
        preview: str,
        *,
        sender_id: uuid.UUID,
        conversation_id: uuid.UUID,
        message_id: uuid.UUID,
    ) -> None:
        payload = {
            "recipient_id": str(recipient_id),
            "title": "New message",
            "body": preview,
            "type": "chat_message",
            "sender_id": str(sender_id),
            "conversation_id": str(conversation_id),
            "message_id": str(message_id),
            "url": f"/dashboard/messages?conversation={conversation_id}",
        }
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(
                    f"{settings.notification_service_url}/api/v1/notifications/push",
                    json=payload,
                    headers={"X-Internal-Service-Token": settings.internal_service_token},
                )
        except httpx.HTTPError:
            logger.warning("Notification Service unreachable; recipient=%s", recipient_id)


notification_client = NotificationClient()
