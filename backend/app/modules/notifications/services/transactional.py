"""Transactional email/SMS delivery for auth flows (OTP codes, password-reset
links). Called from the internal endpoints in app/api.py, which auth-service
hits through its NotificationClient.

Delivery is best-effort and provider-agnostic:
  * email — plain SMTP (smtplib, run off the event loop) when SMTP_HOST is
    set; otherwise no provider.
  * sms   — generic HTTP JSON POST to SMS_GATEWAY_URL when set; otherwise
    no provider.
When no provider is configured the Notification row is still persisted with
status "pending" and the secret (code / reset link) is written to this
service's log at INFO level so local development has a way to read it. The
secret is never stored in the notifications table: a member can read their
own notification history in-app, which would defeat email/phone
verification if the code were sitting there.
"""

import asyncio
import json
import logging
import smtplib
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from email.message import EmailMessage
from pathlib import Path

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.notifications.core import settings
from app.modules.notifications.models import Notification

logger = logging.getLogger(__name__)


@dataclass
class DeliveryResult:
    notification: Notification
    provider: str  # "smtp" | "sms_gateway" | "none"


def _send_email_sync(to_email: str, subject: str, body: str) -> None:
    message = EmailMessage()
    message["From"] = f"{settings.smtp_from_name} <{settings.smtp_from_email}>"
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
        if settings.smtp_use_tls:
            smtp.starttls()
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password or "")
        smtp.send_message(message)


async def _send_sms(to_phone: str, body: str) -> None:
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            settings.sms_gateway_url,
            json={"to": to_phone, "sender": settings.sms_sender_id, "message": body},
            headers={"Authorization": f"Bearer {settings.sms_gateway_api_key or ''}"},
        )
        response.raise_for_status()


def _append_dev_outbox(entry: dict) -> None:
    if not settings.dev_outbox_file:
        return
    try:
        path = Path(settings.dev_outbox_file)
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except OSError as exc:
        logger.warning("dev outbox write failed: %s", exc)


class TransactionalService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def _deliver(
        self,
        *,
        recipient_id: uuid.UUID,
        channel: str,
        recipient: str | None,
        subject: str,
        body: str,
        stored_message: str,
        extra: dict,
        secret_for_dev_log: str,
    ) -> DeliveryResult:
        provider = "none"
        status = "pending"
        sent_at: datetime | None = None
        error: str | None = None

        try:
            if channel == "email" and recipient and settings.smtp_configured:
                await asyncio.to_thread(_send_email_sync, recipient, subject, body)
                provider, status, sent_at = "smtp", "sent", datetime.now(timezone.utc)
            elif channel == "sms" and recipient and settings.sms_configured:
                await _send_sms(recipient, body)
                provider, status, sent_at = "sms_gateway", "sent", datetime.now(timezone.utc)
        except Exception as exc:  # noqa: BLE001 — a provider failure must not 500 the auth flow
            status, error = "failed", type(exc).__name__
            logger.warning("transactional delivery failed channel=%s provider=%s error=%s", channel, provider, error)

        if provider == "none" and not settings.is_production:
            # Local development has no SMTP/SMS provider: surface the secret
            # in this service's console AND in a local outbox file (like a
            # Mailhog-style catch-all) so the flow can still be exercised
            # end to end. Never written in production-like environments.
            logger.info(
                "DEV DELIVERY (no %s provider configured) to=%s purpose=%s -> %s",
                channel, recipient, extra.get("purpose"), secret_for_dev_log,
            )
            _append_dev_outbox(
                {
                    "at": datetime.now(timezone.utc).isoformat(),
                    "channel": channel,
                    "to": recipient,
                    "purpose": extra.get("purpose"),
                    "subject": subject,
                    "secret": secret_for_dev_log,
                    "body": body,
                }
            )

        notification = Notification(
            recipient_id=recipient_id,
            type=channel,
            subject=subject,
            message=stored_message,
            status=status,
            sent_at=sent_at,
            extra={**extra, "provider": provider, **({"error": error} if error else {})},
        )
        self.session.add(notification)
        await self.session.commit()
        await self.session.refresh(notification)
        return DeliveryResult(notification=notification, provider=provider)

    async def send_otp(
        self, *, recipient_id: uuid.UUID, channel: str, recipient: str | None, code: str, purpose: str,
        expires_in_minutes: int,
    ) -> DeliveryResult:
        purpose_label = {
            "email_verification": "verify your email address",
            "phone_verification": "verify your mobile number",
            "login": "sign in",
        }.get(purpose, "continue")
        body = (
            f"Your Community Matrimony code to {purpose_label} is {code}. "
            f"It expires in {expires_in_minutes} minutes. Never share this code with anyone."
        )
        return await self._deliver(
            recipient_id=recipient_id,
            channel=channel,
            recipient=recipient,
            subject="Your Community Matrimony verification code",
            body=body,
            stored_message=f"A one-time code was sent to your {'email' if channel == 'email' else 'mobile number'} to {purpose_label}.",
            extra={"purpose": purpose, "channel": channel},
            secret_for_dev_log=f"code={code}",
        )

    async def send_password_reset(
        self, *, recipient_id: uuid.UUID, email: str, reset_url: str, expires_in_minutes: int,
    ) -> DeliveryResult:
        body = (
            "We received a request to reset your Community Matrimony password.\n\n"
            f"Reset it here: {reset_url}\n\n"
            f"This link expires in {expires_in_minutes} minutes. If you did not ask for a reset, ignore this email."
        )
        return await self._deliver(
            recipient_id=recipient_id,
            channel="email",
            recipient=email,
            subject="Reset your Community Matrimony password",
            body=body,
            stored_message="A password-reset link was sent to your email address.",
            extra={"purpose": "password_reset", "channel": "email"},
            secret_for_dev_log=f"reset_url={reset_url}",
        )
