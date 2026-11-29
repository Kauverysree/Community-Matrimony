from dataclasses import dataclass, field
from functools import lru_cache

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic_settings import BaseSettings, SettingsConfigDict
from app.core.platform import internal_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "revenue-service"
    environment: str = "development"
    debug: bool = False
    port: int = 8018
    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    user_service_url: str = internal_url("auth")
    cors_allowed_origins: str = "http://localhost:3000"

    # Razorpay credentials — deliberately the ONLY place account identity
    # enters this service. Every code path (order creation, signature
    # verification, webhook verification) reads through these settings, so
    # moving from the developer's personal test account to the client's live
    # account is a pure environment-variable swap (see .env.example) with no
    # source change. RAZORPAY_MODE is descriptive only (surfaced in
    # responses/logs for operators) — the key prefix (rzp_test_/rzp_live_)
    # is what Razorpay itself actually keys off of.
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    razorpay_mode: str = "test"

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


def validate_production_secrets() -> None:
    if settings.is_production and settings.jwt_secret_key in _INSECURE_JWT_SECRET_DEFAULTS:
        raise RuntimeError(f"JWT_SECRET_KEY is insecure while ENVIRONMENT='{settings.environment}' looks production-like.")
    if settings.is_production:
        if not settings.razorpay_key_id or not settings.razorpay_key_secret or not settings.razorpay_webhook_secret:
            raise RuntimeError("RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET/RAZORPAY_WEBHOOK_SECRET must be set in production.")
        if settings.razorpay_key_id.startswith("rzp_test_"):
            raise RuntimeError(
                "RAZORPAY_KEY_ID is a test-mode key ('rzp_test_...') while ENVIRONMENT="
                f"'{settings.environment}' looks production-like. Refusing to start with test credentials in production."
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
