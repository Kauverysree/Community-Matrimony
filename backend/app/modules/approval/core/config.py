from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from app.core.platform import internal_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "approval-service"
    environment: str = "development"
    debug: bool = False
    port: int = 8004

    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    user_service_url: str = internal_url("auth")
    bride_service_url: str = internal_url("bride")
    groom_service_url: str = internal_url("groom")
    community_admin_service_url: str = internal_url("community_admin")
    cors_allowed_origins: str = "http://localhost:3000"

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
    if settings.is_production and settings.jwt_secret_key in _INSECURE_JWT_SECRET_DEFAULTS:
        raise RuntimeError(f"JWT_SECRET_KEY is insecure while ENVIRONMENT='{settings.environment}' looks production-like.")
