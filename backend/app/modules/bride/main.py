from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.modules.bride.admin import register_admin
from app.modules.bride.api.v1.router import api_router
from app.modules.bride.core.config import settings, validate_production_secrets
from app.modules.bride.db.base import Base
from app.modules.bride.db.session import engine

# Import models so their tables are registered on Base.metadata before create_all.
from app.modules.bride.models import hobby, preference, profile  # noqa: F401


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_production_secrets()
    # Dev-grade bootstrap: create tables if missing. Production deployments
    # should switch to Alembic migrations (see services/auth-service/alembic)
    # once this service's schema stabilizes.
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


app = FastAPI(
    title="Community Matrimony - Bride Service",
    description="Independent microservice owning bride profile data and its own database.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)

app.include_router(api_router)
# DB console at /admin, gated on a super_admin JWT from the User Service (see app/admin.py).
register_admin(app)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok", "service": settings.service_name}
