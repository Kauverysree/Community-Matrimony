from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.modules.roles_permissions.admin import register_admin
from app.modules.roles_permissions.api import router
from app.modules.roles_permissions.core import settings, validate_production_secrets
from app.modules.roles_permissions.db import Base, engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_production_secrets()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


app = FastAPI(title="Community Matrimony - Roles & Permissions Service", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_origins_list, allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.include_router(router)
# DB console at /admin, gated on a super_admin JWT from the User Service (see app/admin.py).
register_admin(app)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok", "service": settings.service_name}
