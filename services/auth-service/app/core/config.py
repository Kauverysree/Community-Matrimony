from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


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

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/CommunityMatrimony2026"

    # Read-only-console connections to every other microservice's own
    # database (see app/core/admin_services.py) — this service never writes
    # application data through these, only sqladmin's DB viewer/editor uses
    # them. Defaults match docker/docker-compose.yml's service hostnames;
    # override via .env for local (non-docker) development.
    bride_database_url: str = "postgresql+asyncpg://postgres:postgres@bride_db:5432/bride_db"
    groom_database_url: str = "postgresql+asyncpg://postgres:postgres@groom_db:5432/groom_db"
    approval_database_url: str = "postgresql+asyncpg://postgres:postgres@approval_db:5432/approval_db"
    documents_database_url: str = "postgresql+asyncpg://postgres:postgres@documents_db:5432/documents_db"
    horoscope_database_url: str = "postgresql+asyncpg://postgres:postgres@horoscope_db:5432/horoscope_db"
    master_database_url: str = "postgresql+asyncpg://postgres:postgres@master_db:5432/master_db"
    success_database_url: str = "postgresql+asyncpg://postgres:postgres@success_db:5432/success_db"
    reports_database_url: str = "postgresql+asyncpg://postgres:postgres@reports_db:5432/reports_db"
    notif_database_url: str = "postgresql+asyncpg://postgres:postgres@notif_db:5432/notif_db"
    cms_database_url: str = "postgresql+asyncpg://postgres:postgres@cms_db:5432/cms_db"
    ads_database_url: str = "postgresql+asyncpg://postgres:postgres@ads_db:5432/ads_db"
    settings_database_url: str = "postgresql+asyncpg://postgres:postgres@settings_db:5432/settings_db"
    community_database_url: str = "postgresql+asyncpg://postgres:postgres@community_db:5432/community_db"
    roles_database_url: str = "postgresql+asyncpg://postgres:postgres@roles_db:5432/roles_db"
    audit_database_url: str = "postgresql+asyncpg://postgres:postgres@audit_db:5432/audit_db"
    support_database_url: str = "postgresql+asyncpg://postgres:postgres@support_db:5432/support_db"
    revenue_database_url: str = "postgresql+asyncpg://postgres:postgres@revenue_db:5432/revenue_db"

    # HTTP base URLs of the Bride/Groom Services — profiles created through
    # this service's /api/v1/profiles are forwarded there so each service's
    # own database (the actual source of truth for bride/groom profiles,
    # including ones still pending_approval) stays in sync. Defaults are for
    # local (non-docker) dev; docker-compose.yml overrides these to the
    # in-network service hostnames.
    bride_service_url: str = "http://localhost:8002"
    groom_service_url: str = "http://localhost:8003"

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


def validate_production_secrets() -> None:
    """Fail fast at startup if running in a production-like environment with
    an insecure default JWT secret. Additive/internal-only: does not affect
    any request/response contract. Called from app.main's lifespan startup
    (see app/main.py) so misconfiguration is caught before the service
    starts accepting traffic, rather than failing silently."""
    if settings.is_production and settings.jwt_secret_key in _INSECURE_JWT_SECRET_DEFAULTS:
        raise RuntimeError(
            "JWT_SECRET_KEY is set to an insecure default while ENVIRONMENT="
            f"'{settings.environment}' looks production-like. Refusing to start. "
            "Set a strong, unique JWT_SECRET_KEY for this environment."
        )
