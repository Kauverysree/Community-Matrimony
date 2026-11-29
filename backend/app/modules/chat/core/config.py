from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from app.core.platform import internal_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "chat-service"
    environment: str = "development"
    debug: bool = False
    port: int = 8019


    # Must match auth-service's JWT_SECRET_KEY — this service only verifies
    # tokens minted by auth-service, it never issues its own.
    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"

    # Shared Redis instance (see docker/docker-compose.yml), but on its own
    # DB index so pub/sub channels, presence, and typing keys never collide
    # with auth-service's cache/rate-limit keys living on index 1.
    redis_url: str = "redis://localhost:6379/3"

    cors_allowed_origins: str = "http://localhost:3000"

    log_level: str = "INFO"

    # notifications-service — fired after a message is persisted to push a
    # background notification to the recipient (see
    # app/services/notification_client.py). Must match notifications-service's
    # own INTERNAL_SERVICE_TOKEN — that service rejects push requests without it.
    notification_service_url: str = internal_url("notifications")
    internal_service_token: str = "change-me-internal-service-token"

    message_max_length: int = 4000
    message_page_size_default: int = 50
    message_page_size_max: int = 100

    # Presence heartbeat: a connection is considered stale (and its presence
    # contribution discarded) if this many seconds pass without a client
    # ping — a safety net for ungraceful disconnects (crash, network black
    # hole) that never reach the WebSocket's disconnect handler.
    presence_ttl_seconds: int = 60
    typing_ttl_seconds: int = 6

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
        raise RuntimeError(
            f"JWT_SECRET_KEY is insecure while ENVIRONMENT='{settings.environment}' looks production-like."
        )
