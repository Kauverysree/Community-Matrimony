"""Shared runtime for the single Community Matrimony backend.

Every former microservice now runs as a module inside one FastAPI process
(see app/main.py) and keeps its own tables in its own PostgreSQL schema of one
database. A module's engine sets `search_path` to that schema, so module code,
raw SQL and Alembic migrations stay unchanged and table names never collide.

Modules still call each other over HTTP, now through this same process:
INTERNAL_API_URL + "/<module prefix>".
"""
from dataclasses import dataclass
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine


@dataclass(frozen=True)
class Module:
    package: str  # python package under app/modules
    prefix: str  # URL mount path, e.g. /auth
    schema: str  # PostgreSQL schema holding this module's tables


# Startup order matters: auth seeds roles and permissions first.
MODULES: tuple[Module, ...] = tuple(
    Module(pkg, pkg.replace("_", "-"), pkg)
    for pkg in (
        "auth", "master_data", "bride", "groom", "approval", "community_admin",
        "revenue", "horoscope", "notifications", "chat", "documents", "success",
        "reports", "cms", "ads", "settings", "roles_permissions", "audit_logs",
        "support_ticket",
    )
)
MODULES_BY_PACKAGE = {m.package: m for m in MODULES}


class PlatformSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/community_matrimony"
    # How modules reach each other: this process itself.
    internal_api_url: str = "http://127.0.0.1:8000"
    # Public origin of this backend, used in links handed to browsers.
    public_api_url: str = "http://localhost:8000"
    # The web app's address; the API root (GET /) redirects there. Same
    # variable the auth module uses for password-reset links.
    web_base_url: str = "http://localhost:3000"
    # One pool per module; keep small so 19 pools fit a free-tier Postgres.
    db_pool_size: int = 2
    db_max_overflow: int = 3
    run_migrations: bool = True


@lru_cache
def platform_settings() -> PlatformSettings:
    return PlatformSettings()


def async_database_url(url: str | None = None) -> str:
    """Render and most hosts hand out postgres:// or postgresql:// URLs;
    SQLAlchemy needs the asyncpg driver named explicitly."""
    url = url or platform_settings().database_url
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+asyncpg://" + url[len(prefix):]
    return url


def make_engine(schema: str, *, echo: bool = False) -> AsyncEngine:
    url = async_database_url()
    if not url.startswith("postgresql"):
        return create_async_engine(url, echo=echo)
    s = platform_settings()
    return create_async_engine(
        url,
        echo=echo,
        pool_pre_ping=True,
        pool_size=s.db_pool_size,
        max_overflow=s.db_max_overflow,
        pool_recycle=1800,
        connect_args={"server_settings": {"search_path": f"{schema},public"}},
    )


def internal_url(package: str) -> str:
    return f"{platform_settings().internal_api_url.rstrip('/')}/{MODULES_BY_PACKAGE[package].prefix}"


def public_url(package: str) -> str:
    return f"{platform_settings().public_api_url.rstrip('/')}/{MODULES_BY_PACKAGE[package].prefix}"
