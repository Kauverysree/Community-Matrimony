import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.modules.notifications.db import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Notification(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "notifications"

    recipient_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    type: Mapped[str] = mapped_column(String(20), nullable=False)  # email, sms, push, chat_message
    subject: Mapped[str | None] = mapped_column(String(200), nullable=True)
    message: Mapped[str] = mapped_column(String(2000), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")  # pending, sent, failed
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # NULL = unread. Drives the bell badge / notifications page (see
    # app/api.py's /me endpoints) — deliberately a nullable timestamp rather
    # than a bool so "when did they read it" is available for free.
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Same fields PushSendRequest carries (url, conversation_id, sender_id,
    # message_id) — kept here too so the in-app notifications page can
    # deep-link exactly like a push notification click does, without a
    # second parallel schema. Nullable/sparse by design: not every
    # notification type will populate every field.
    extra: Mapped[dict | None] = mapped_column(JSONB, nullable=True)


class PushDevice(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One row per browser/PWA install an app user has registered for Web
    Push (see app/webpush_service.py — raw VAPID-authenticated Web Push,
    deliberately not Firebase Cloud Messaging: sending only needs the VAPID
    keypair this service already holds, not an external Google Cloud
    service-account credential). Keyed by (user_id, device_id) rather than by
    the subscription itself: `device_id` is a UUID the frontend generates
    once and persists in localStorage (see
    apps/web/lib/notifications/deviceId.ts), so re-registering (e.g. the
    browser silently rotated the subscription) updates the existing row
    instead of leaving the old one as an orphaned dead row. There is
    deliberately no `channel` column — Electron never registers here at all
    (it rides the existing chat WebSocket for native notifications instead,
    see ARCHITECTURE notes in app/services/notification_dispatch.py), so
    every row in this table is inherently a browser/PWA target and no
    cross-channel branching is needed."""

    __tablename__ = "push_devices"
    __table_args__ = (UniqueConstraint("user_id", "device_id", name="uq_push_devices_user_device"),)

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    device_id: Mapped[str] = mapped_column(String(100), nullable=False)
    # The browser's PushSubscription.toJSON() shape: {endpoint, keys:
    # {p256dh, auth}} — everything pywebpush needs to encrypt and address a
    # push message to this exact browser install.
    subscription: Mapped[dict] = mapped_column(JSONB, nullable=False)
    platform: Mapped[str] = mapped_column(String(20), nullable=False, default="web")
    last_seen: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
