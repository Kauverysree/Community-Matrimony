import uuid

import httpx

from app.modules.auth.core.config import settings
from app.modules.auth.core.logging import get_logger

logger = get_logger(__name__)


class NotificationClient:
    """Thin REST client to the Notification Service's internal endpoints
    (POST /api/v1/notifications/otp and /password-reset). Those routes are
    protected by the shared X-Internal-Service-Token header, so the token
    here must match INTERNAL_SERVICE_TOKEN in notifications-service/.env.
    Falls back to a warning log when the Notification Service is
    unavailable (e.g. during Auth Service standalone dev)."""

    async def send_otp(
        self, user_id: uuid.UUID, email: str | None, phone: str | None, channel: str, code: str, purpose: str,
    ) -> None:
        payload = {
            "recipient_id": str(user_id),
            "channel": channel,
            "recipient": email if channel == "email" else phone,
            "code": code,
            "purpose": purpose,
            "expires_in_minutes": settings.otp_expire_minutes,
        }
        await self._dispatch("/api/v1/notifications/otp", payload)

    async def send_password_reset(self, user_id: uuid.UUID, email: str, reset_token: str) -> None:
        payload = {
            "recipient_id": str(user_id),
            "email": email,
            "reset_url": f"{settings.web_base_url.rstrip('/')}/reset-password?token={reset_token}",
            "expires_in_minutes": settings.password_reset_token_expire_minutes,
        }
        await self._dispatch("/api/v1/notifications/password-reset", payload)

    async def send_member_push(
        self, recipient_id: uuid.UUID, *, title: str, body: str, type: str, url: str,
        sender_id: uuid.UUID | None = None, sender_name: str | None = None,
    ) -> None:
        """Member-to-member event (interest sent/accepted/declined) through the
        same internal /push path chat-service uses — notifications-service
        records the in-app (bell) row and fans out to registered devices."""
        payload = {
            "recipient_id": str(recipient_id),
            "title": title,
            "body": body,
            "type": type,
            "url": url,
            "sender_id": str(sender_id) if sender_id else None,
            "sender_name": sender_name,
        }
        await self._dispatch("/api/v1/notifications/push", payload)

    async def _dispatch(self, path: str, payload: dict) -> None:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.post(
                    f"{settings.notification_service_url.rstrip('/')}{path}",
                    json=payload,
                    headers={"X-Internal-Service-Token": settings.internal_service_token},
                )
            if response.status_code >= 400:
                logger.warning(
                    "Notification Service rejected dispatch; endpoint=%s status=%s", path, response.status_code,
                )
        except httpx.HTTPError:
            # Do not log `payload` here: it can contain OTP codes / password-reset
            # tokens, which must never be written to logs.
            logger.warning("Notification Service unreachable; endpoint=%s", path)


notification_client = NotificationClient()
