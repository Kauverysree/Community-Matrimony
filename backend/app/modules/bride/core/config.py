from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from app.core.platform import internal_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "bride-service"
    environment: str = "development"
    debug: bool = False
    port: int = 8002


    # Must match auth-service's JWT_SECRET_KEY — this service only verifies
    # tokens minted by auth-service, it never issues its own.
    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"

    # Base URL of the User (auth) Service — called to create the profile
    # owner's login account, since the users table lives in that service's
    # own database, not this one.
    user_service_url: str = internal_url("auth")
    approval_service_url: str = internal_url("approval")
    revenue_service_url: str = internal_url("revenue")
    master_data_service_url: str = internal_url("master_data")

    cors_allowed_origins: str = "http://localhost:3000"
    log_level: str = "INFO"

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

_INSECURE_JWT_SECRET_DEFAULTS = {"change-me", "change-me-to-a-random-64-char-secret-in-production"}


def validate_production_secrets() -> None:
    """Fail fast if running production-like with the shared dev JWT secret still set."""
    if settings.is_production and settings.jwt_secret_key in _INSECURE_JWT_SECRET_DEFAULTS:
        raise RuntimeError(
            "JWT_SECRET_KEY is insecure while ENVIRONMENT="
            f"'{settings.environment}' looks production-like. Refusing to start."
        )
