from dataclasses import dataclass, field
from functools import lru_cache

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
from app.core.platform import internal_url, public_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    service_name: str = "horoscope-service"
    environment: str = "development"
    debug: bool = False
    port: int = 8006
    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    user_service_url: str = internal_url("auth")
    cors_allowed_origins: str = "http://localhost:3000"

    # Horoscope template logo uploads (see app/uploads.py), served back out at
    # PUBLIC_BASE_URL/uploads/<subdir>/<filename> — same local-disk pattern as
    # auth-service's selfie/profile-photo storage.
    upload_dir: str = "uploads"
    public_base_url: str = Field(default_factory=lambda: public_url("horoscope"), validation_alias="HOROSCOPE_PUBLIC_BASE_URL")

    # Same private S3 bucket as auth-service (see app/media_storage.py).
    # Leave AWS_S3_BUCKET empty to keep storing logos on local disk.
    storage_backend: str = "auto"
    aws_region: str = "ap-south-1"
    aws_s3_bucket: str = ""
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    aws_s3_endpoint_url: str = ""
    s3_presign_get_ttl: int = 3600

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


def require_role(role: str):
    def _check(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if role not in user.roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Missing role: {role}")
        return user

    return _check
