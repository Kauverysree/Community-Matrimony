"""Sends push notifications via raw Web Push (RFC 8030) + VAPID (RFC 8292)
instead of Firebase Cloud Messaging. This is a deliberate architecture
choice, not a workaround: FCM's HTTP v1 send API requires a Firebase
service-account credential (a Google Cloud IAM artifact you generate by hand
in a console and can't be produced from code), while raw Web Push only needs
the VAPID keypair this service already owns (see app/core.py) — so sending
actually works the moment the service is running, nothing external to wait
on. Every major browser's push service (Chrome/Edge -> FCM, Firefox ->
Mozilla autopush, ...) accepts standard VAPID-authenticated Web Push
regardless of who sends it; you don't need a Firebase project to use
Chrome's push infrastructure, only to use Firebase's *convenience wrapper*
around it.
"""

import json
import logging
from dataclasses import dataclass

from pywebpush import WebPushException, webpush

from app.modules.notifications.core import settings

logger = logging.getLogger(__name__)


@dataclass
class PushResult:
    ok: bool
    # True when the push service itself says this subscription is dead
    # (410 Gone / 404 — uninstalled, cleared site data, expired
    # subscription). The caller should delete the push_devices row.
    subscription_invalid: bool = False


def send_push_notification(subscription: dict, title: str, body: str, data: dict[str, str] | None = None) -> PushResult:
    """Sends to a single PushSubscription. Never raises — an unreachable
    push service or a dead subscription must not fail the caller's request,
    since the underlying event (e.g. a chat message) is already persisted
    regardless."""
    if not settings.vapid_private_key or not settings.vapid_public_key:
        logger.warning("VAPID keys not configured; push notifications are disabled")
        return PushResult(ok=False)

    payload = {"title": title, "body": body, **{k: v for k, v in (data or {}).items() if v is not None}}

    try:
        webpush(
            subscription_info=subscription,
            data=json.dumps(payload),
            vapid_private_key=settings.vapid_private_key,
            vapid_claims={"sub": f"mailto:{settings.vapid_claim_email}"},
        )
        return PushResult(ok=True)
    except WebPushException as exc:
        status_code = exc.response.status_code if exc.response is not None else None
        if status_code in (404, 410):
            # The push service itself says this endpoint no longer exists —
            # documented as safe/expected to prune (same as FCM's
            # UnregisteredError, just over the generic Web Push protocol).
            logger.info("Push subscription no longer valid (status=%s); will be removed", status_code)
            return PushResult(ok=False, subscription_invalid=True)
        logger.warning("Failed to send push notification (status=%s)", status_code, exc_info=True)
        return PushResult(ok=False)
    except Exception:
        logger.exception("Unexpected error sending push notification")
        return PushResult(ok=False)
