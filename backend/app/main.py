"""Community Matrimony backend: one process, one database.

Each module in app/modules (the former microservices) is a complete FastAPI
app mounted under its own prefix, e.g. /auth/api/v1/..., /chat/ws/...
Module tables live in their own PostgreSQL schema (see app/core/platform.py).

Startup: create schemas -> run each module's Alembic migrations -> run each
module's own lifespan (create_all, seeding) in MODULES order.
"""
import asyncio
import importlib
import logging
from contextlib import AsyncExitStack, asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from sqlalchemy import text

from app.core.migrations import upgrade_all
from app.core.platform import MODULES, async_database_url, make_engine, platform_settings

logger = logging.getLogger("community_matrimony")


class IsolatedMount:
    """Runs a mounted module as if it were the root app for url_for().

    Starlette resolves request.url_for() against scope["router"], which the
    outer app sets. Every module's sqladmin console registers routes named
    "admin:*", so through the outer router they would all resolve to the first
    module's console. Dropping the key lets each module's own router claim it,
    and making the mount point the app root keeps /<prefix> in generated URLs.
    """

    def __init__(self, app: FastAPI):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] in ("http", "websocket"):
            scope = dict(scope)
            scope.pop("router", None)
            scope["app_root_path"] = scope.get("root_path", "")
        await self.app(scope, receive, send)


SUB_APPS: dict[str, FastAPI] = {
    m.prefix: importlib.import_module(f"app.modules.{m.package}.main").app for m in MODULES
}


async def ensure_schemas() -> None:
    if not async_database_url().startswith("postgresql"):
        return
    engine = make_engine("public")
    try:
        async with engine.begin() as conn:
            for m in MODULES:
                await conn.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{m.schema}"'))
    finally:
        await engine.dispose()


@asynccontextmanager
async def lifespan(_: FastAPI):
    await ensure_schemas()
    if platform_settings().run_migrations:
        # Alembic's env.py drives its own event loop; keep it off ours.
        await asyncio.to_thread(upgrade_all)
    async with AsyncExitStack() as stack:
        for prefix, sub in SUB_APPS.items():
            await stack.enter_async_context(sub.router.lifespan_context(sub))
            logger.info("module /%s started", prefix)
        yield


app = FastAPI(
    title="Community Matrimony API",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

for _prefix, _sub in SUB_APPS.items():
    app.mount(f"/{_prefix}", IsolatedMount(_sub))


@app.get("/", include_in_schema=False)
async def root() -> RedirectResponse:
    """Someone opening the API address in a browser lands on the app's
    sign-in page instead of a bare "Not Found"."""
    return RedirectResponse(platform_settings().web_base_url, status_code=307)


@app.get("/health", tags=["Health"])
async def health() -> dict:
    return {"status": "ok", "modules": [m.prefix for m in MODULES]}
