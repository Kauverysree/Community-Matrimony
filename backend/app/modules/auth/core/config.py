from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from app.core.platform import internal_url, public_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "auth-service"
    environment: str = "development"
    # Secure-by-default: debug must be explicitly enabled via DEBUG=true in the
    # environment (already done in .env / .env.example for local dev). This avoids
    # accidentally running with verbose SQL echo / stack traces if a deployment
    # forgets to set an env var.
    debug: bool = False
    port: int = 8001

    # HTTP base URLs of the Bride/Groom Services — profiles created through
    # this service's /api/v1/profiles are forwarded there so each service's
    # own database (the actual source of truth for bride/groom profiles,
    # including ones still pending_approval) stays in sync. Defaults are for
    # local (non-docker) dev; docker-compose.yml overrides these to the
    # in-network service hostnames.
    bride_service_url: str = internal_url("bride")
    groom_service_url: str = internal_url("groom")

    # HTTP base URL of the Approval Service — used for the member-interest
    # (send/accept/decline/status) calls behind GET /profiles/{id}/browse and
    # POST /profiles/{id}/interest. Same "call the owning service directly"
    # pattern as bride_service_url/groom_service_url above.
    approval_service_url: str = internal_url("approval")

    # HTTP base URL of the Notification Service — OTP codes and password-
    # reset links are handed off there (see app/services/notification_client.py).
    # Its internal endpoints require the shared X-Internal-Service-Token
    # header, so internal_service_token must match INTERNAL_SERVICE_TOKEN in
    # services/notifications-service/.env.
    notification_service_url: str = internal_url("notifications")
    internal_service_token: str = "change-me-internal-service-token"

    # Public URL of the web app — used to build the password-reset link that
    # is delivered to a member (apps/web /reset-password?token=...).
    web_base_url: str = "http://localhost:3000"

    # Unauthenticated self-service admin creation (POST /auth/register-admin)
    # is a UI-preview helper only. It is OFF by default, even in development;
    # set ENABLE_DEMO_ADMIN_REGISTER=true on a throwaway local machine if the
    # bootstrap-admin page is needed. Never reachable in production regardless.
    enable_demo_admin_register: bool = False

    # Demo logins (superadmin/admin/bride/groom with password = username) are
    # seeded in development/local/test only. SEED_DEMO_USERS=true forces them
    # on elsewhere, e.g. a throwaway demo deployment. Never on a real site.
    seed_demo_users: bool = False
    # Super admin created (or its password re-synced) on every start when both
    # are set. This is how the first admin signs in on a fresh deployment.
    bootstrap_admin_email: str = ""
    bootstrap_admin_password: str = ""
    # One login per user type (admin, communityadmin, bride, groom), all with
    # this password, created or re-synced on every start when set. For a
    # shared demo/staging site: Render generates it (render.yaml), so it is
    # never password = username like the development logins.
    demo_accounts_password: str = ""

    # Local disk storage for in-app selfie captures (see
    # ProfileService.create's selfie_base64 handling) — mounted read-only at
    # /uploads in app/main.py. No S3/blob store exists anywhere in this repo
    # yet, so local disk is the smallest addition consistent with that.
    upload_dir: str = "uploads"
    public_base_url: str = Field(default_factory=lambda: public_url("auth"), validation_alias="AUTH_PUBLIC_BASE_URL")

    # --- Media storage (see app/media/) -------------------------------------
    # "s3"   -> private AWS S3 bucket (production / free-tier account).
    # "local" -> files under MEDIA_LOCAL_DIR, served through the same signed
    #            gateway URLs (dev without AWS keys, and the test suite).
    # "auto" -> s3 when AWS_S3_BUCKET + credentials are set, otherwise local.
    storage_backend: str = "auto"
    aws_region: str = "ap-south-1"
    aws_s3_bucket: str = ""
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    # Optional: custom endpoint (MinIO / LocalStack). Leave empty for AWS.
    aws_s3_endpoint_url: str = ""
    media_local_dir: str = "media"
    # Presigned upload (POST) lifetime, and presigned GET lifetime for the
    # redirect the gateway issues. Gateway URLs themselves live longer and are
    # re-minted on every API read (see app/media/urls.py).
    s3_presign_upload_ttl: int = 300
    s3_presign_get_ttl: int = 3600
    media_url_ttl_hours: int = 12
    max_upload_mb: int = 10
    max_document_mb: int = 8

    redis_url: str = "redis://localhost:6379/1"

    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30

    otp_length: int = 6
    otp_expire_minutes: int = 5
    otp_max_attempts: int = 5

    password_reset_token_expire_minutes: int = 30

    cors_allowed_origins: str = "http://localhost:3000"

    log_level: str = "INFO"

    # Additive logging config (see app/core/logging.py). Defaults keep the
    # existing stdout-only behavior working (LOG_TO_FILE defaults to enabled
    # but silently no-ops if the directory can't be created/written).
    log_to_file: bool = True
    log_dir: str = "logs"
    log_max_bytes: int = 10 * 1024 * 1024  # 10 MB per file, adjustable
    log_backup_count: int = 5

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_allowed_origins.split(",") if origin.strip()]

    @property
    def resolved_storage_backend(self) -> str:
        backend = self.storage_backend.strip().lower()
        if backend in ("s3", "local"):
            return backend
        has_aws = bool(self.aws_s3_bucket and self.aws_access_key_id and self.aws_secret_access_key)
        return "s3" if has_aws else "local"

    @property
    def is_production(self) -> bool:
        return self.environment.lower() not in ("development", "staging", "local", "test")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

# Insecure-default JWT signing key. Fine for local dev (matches
# .env.example's placeholder), but must never be silently accepted in a
# production-like environment - a deployment that forgets to set
# JWT_SECRET_KEY would otherwise sign tokens with a publicly-known value.
_INSECURE_JWT_SECRET_DEFAULTS = {"change-me", "change-me-to-a-random-64-char-secret-in-production"}
_INSECURE_INTERNAL_TOKEN_DEFAULTS = {"change-me-internal-service-token"}


def validate_production_secrets() -> None:
    """Fail fast at startup if running in a production-like environment with
    an insecure default JWT secret or internal-service token. Additive/
    internal-only: does not affect any request/response contract. Called from
    app.main's lifespan startup (see app/main.py) so misconfiguration is
    caught before the service starts accepting traffic, rather than failing
    silently."""
    if settings.is_production and settings.jwt_secret_key in _INSECURE_JWT_SECRET_DEFAULTS:
        raise RuntimeError(
            "JWT_SECRET_KEY is set to an insecure default while ENVIRONMENT="
            f"'{settings.environment}' looks production-like. Refusing to start. "
            "Set a strong, unique JWT_SECRET_KEY for this environment."
        )
    if settings.is_production and settings.internal_service_token in _INSECURE_INTERNAL_TOKEN_DEFAULTS:
        raise RuntimeError(
            "INTERNAL_SERVICE_TOKEN is set to an insecure default while ENVIRONMENT="
            f"'{settings.environment}' looks production-like. Refusing to start. "
            "Set the same strong INTERNAL_SERVICE_TOKEN here and in notifications-service."
        )
