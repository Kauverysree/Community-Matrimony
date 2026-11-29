import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class NotificationCreateRequest(BaseModel):
    recipient_id: uuid.UUID
    type: str
    subject: str | None = None
    message: str


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    recipient_id: uuid.UUID
    type: str
    subject: str | None
    message: str
    status: str
    sent_at: datetime | None
    read_at: datetime | None
    created_at: datetime
    extra: dict | None = None


class UnreadCountResponse(BaseModel):
    count: int


class PushSubscriptionKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscriptionPayload(BaseModel):
    """The exact shape of `PushSubscription.toJSON()` in the browser — see
    apps/web/lib/notifications/registerPush.ts."""

    endpoint: str
    keys: PushSubscriptionKeys


class DeviceRegisterRequest(BaseModel):
    # Client-generated, persisted in localStorage (see
    # apps/web/lib/notifications/deviceId.ts) — identifies this browser
    # install across subscription rotations.
    device_id: str
    subscription: PushSubscriptionPayload
    platform: str = "web"


class DeviceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    device_id: str
    platform: str
    last_seen: datetime
    created_at: datetime


class PushSendRequest(BaseModel):
    """Sent by other internal services (chat-service today) to trigger a
    push. Fields beyond recipient_id/title/body are optional so the sender
    isn't forced to know things it doesn't have (e.g. chat-service has no
    profile data, so sender_name is normally omitted) — they pass straight
    through into the push payload for the frontend to act on."""

    recipient_id: uuid.UUID
    title: str
    body: str
    notification_id: uuid.UUID = Field(default_factory=uuid.uuid4)
    type: str = "generic"
    sender_id: uuid.UUID | None = None
    sender_name: str | None = None
    conversation_id: uuid.UUID | None = None
    message_id: uuid.UUID | None = None
    url: str | None = None


class OtpDispatchRequest(BaseModel):
    """Sent by auth-service (app/services/notification_client.py) whenever it
    issues a one-time code — email/phone verification or OTP login."""

    recipient_id: uuid.UUID
    channel: str = Field(pattern="^(email|sms)$")
    recipient: str | None = None  # email address or phone number for the channel
    code: str = Field(min_length=4, max_length=8)
    purpose: str = Field(pattern="^(email_verification|phone_verification|login)$")
    expires_in_minutes: int = 5


class PasswordResetDispatchRequest(BaseModel):
    """Sent by auth-service after POST /auth/password/forgot mints a reset token."""

    recipient_id: uuid.UUID
    email: str
    reset_url: str
    expires_in_minutes: int = 30


class DispatchResponse(BaseModel):
    notification_id: uuid.UUID
    status: str
    provider: str
