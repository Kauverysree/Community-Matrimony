from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "auth-service"
    environment: str = "development"
    debug: bool = True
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

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_allowed_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
