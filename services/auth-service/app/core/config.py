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

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/auth_service_db"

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
