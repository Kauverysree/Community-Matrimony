import os

import httpx

from app.core.logging import get_logger

logger = get_logger(__name__)

NOTIFICATION_SERVICE_URL = os.getenv("NOTIFICATION_SERVICE_URL", "http://localhost:8005")


class NotificationClient:
    """Thin REST client to the Notification Service. Falls back to logging when
    the Notification Service is unavailable (e.g. during Auth Service standalone dev)."""

    async def send_otp(self, email: str | None, phone: str | None, channel: str, code: str) -> None:
        payload = {"channel": channel, "recipient": email if channel == "email" else phone, "code": code}
        await self._dispatch("/api/v1/notifications/otp", payload)

    async def send_password_reset(self, email: str, reset_token: str) -> None:
        payload = {"email": email, "reset_token": reset_token}
        await self._dispatch("/api/v1/notifications/password-reset", payload)

    async def _dispatch(self, path: str, payload: dict) -> None:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(f"{NOTIFICATION_SERVICE_URL}{path}", json=payload)
        except httpx.HTTPError:
            # Do not log `payload` here: it can contain OTP codes / password-reset
            # tokens, which must never be written to logs.
            logger.warning("Notification Service unreachable; endpoint=%s", path)


notification_client = NotificationClient()
