from dataclasses import dataclass, field
from functools import lru_cache

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic_settings import BaseSettings, SettingsConfigDict
from app.core.platform import internal_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "notifications-service"
    environment: str = "development"
    debug: bool = False
    port: int = 8010
    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    user_service_url: str = internal_url("auth")
    cors_allowed_origins: str = "http://localhost:3000"

    # VAPID keypair for raw Web Push (RFC 8030 + RFC 8292) — see
    # app/webpush_service.py. Deliberately NOT Firebase: sending a push only
    # needs this keypair, not a Google Cloud service-account credential, so
    # there's nothing external to wait on to make push actually work. The
    # public half is also shipped to the frontend as
    # NEXT_PUBLIC_VAPID_PUBLIC_KEY — it's public by design (it's what
    # PushManager.subscribe() hands to the browser), the private half must
    # never leave the backend. Left unset in dev, push sending is silently
    # disabled rather than failing startup.
    vapid_public_key: str | None = None
    vapid_private_key: str | None = None
    # Contact address FCM/browser push services require in the VAPID JWT
    # claims (`sub`) — used to reach you if your traffic looks abusive, not
    # shown to end users.
    vapid_claim_email: str = "admin@example.com"

    # Shared secret other backend services (chat-service today) present via
    # the X-Internal-Service-Token header to call POST /api/v1/notifications/push.
    # That endpoint fans a push out to whichever devices a recipient_id owns —
    # without this check, anyone who could reach the port could spam
    # arbitrary users, since there's no end-user JWT involved (the caller is
    # a backend, not a signed-in user). Must be set to a real random value in
    # any environment reachable off localhost.
    internal_service_token: str = "change-me-internal-service-token"

    # Transactional email (OTP codes, password-reset links — see
    # app/services/transactional.py). Plain SMTP so any provider works
    # (Gmail app password, SES SMTP, Mailtrap...). Left unset, delivery is
    # recorded as "pending" and the code/link is written to this service's
    # log at INFO level so local development still has a way to read it.
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = True
    smtp_from_email: str = "no-reply@communitymatrimony.local"
    smtp_from_name: str = "Community Matrimony"

    # SMS gateway (generic HTTP POST — MSG91 / Twilio-style JSON endpoint).
    # Left unset, SMS OTPs are recorded as "pending" and logged like email.
    sms_gateway_url: str | None = None
    sms_gateway_api_key: str | None = None
    sms_sender_id: str = "CMATRI"

    # Development catch-all: when no email/SMS provider is configured (and
    # ENVIRONMENT is not production-like) every OTP / reset link is also
    # appended as a JSON line to this file so the flows can be exercised
    # locally. Set DEV_OUTBOX_FILE= (empty) to disable.
    dev_outbox_file: str | None = "logs/dev-outbox.jsonl"

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host)

    @property
    def sms_configured(self) -> bool:
        return bool(self.sms_gateway_url)

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_allowed_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() not in ("development", "staging", "local", "test")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
_INSECURE_JWT_SECRET_DEFAULTS = {"change-me", "change-me-to-a-random-64-char-secret-in-production"}


_INSECURE_INTERNAL_TOKEN_DEFAULTS = {"change-me-internal-service-token"}


def validate_production_secrets() -> None:
    if settings.is_production and settings.jwt_secret_key in _INSECURE_JWT_SECRET_DEFAULTS:
        raise RuntimeError(f"JWT_SECRET_KEY is insecure while ENVIRONMENT='{settings.environment}' looks production-like.")
    if settings.is_production and settings.internal_service_token in _INSECURE_INTERNAL_TOKEN_DEFAULTS:
        raise RuntimeError(
            f"INTERNAL_SERVICE_TOKEN is insecure while ENVIRONMENT='{settings.environment}' looks production-like."
        )


bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    id: str
    roles: list[str] = field(default_factory=list)
    permissions: list[str] = field(default_factory=list)
    community: str | None = None
    district: str | None = None
    place: str | None = None

    @property
    def is_scoped(self) -> bool:
        return self.community is not None


def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)) -> CurrentUser:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token") from exc
    if payload.get("type") != "access":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not an access token")
    return CurrentUser(
        id=payload["sub"], roles=payload.get("roles", []), permissions=payload.get("permissions", []),
        community=payload.get("community"), district=payload.get("district"), place=payload.get("place"),
    )


def require_permission(permission: str):
    def _check(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if permission not in user.permissions:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Missing permission: {permission}")
        return user

    return _check


def require_internal_service(x_internal_service_token: str | None = Header(default=None)) -> None:
    """Gate for endpoints called by other backend services rather than end
    users (see POST /api/v1/notifications/push) — a shared secret instead of
    a user JWT, since there is no signed-in user in that request at all."""
    if not x_internal_service_token or x_internal_service_token != settings.internal_service_token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing or invalid internal service token")
