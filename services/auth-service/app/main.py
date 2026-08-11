from contextlib import asynccontextmanager

import sqlalchemy as sa
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import settings, validate_production_secrets
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger
from app.core.redis import redis_client
from app.db.session import engine

configure_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Fail fast on insecure production config rather than starting up with a
    # known-bad JWT secret (see app/core/config.py::validate_production_secrets).
    validate_production_secrets()
    logger.info("%s starting up on port %s", settings.service_name, settings.port)
    yield
    logger.info("%s shutting down", settings.service_name)
    # Graceful shutdown: close the DB engine's connection pool and the Redis
    # client cleanly so in-flight connections are released instead of being
    # dropped when the process exits (e.g. on SIGTERM from an orchestrator).
    # FastAPI/uvicorn already let in-flight HTTP requests finish before the
    # lifespan shutdown phase runs.
    await engine.dispose()
    await redis_client.aclose()
    logger.info("%s shutdown complete: DB and Redis connections closed", settings.service_name)


app = FastAPI(
    title="Community Matrimony - Auth Service",
    description="Authentication, authorization, and RBAC service.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Compresses response bodies over the size threshold (e.g. GET /users, GET
# /rbac/roles list payloads). Transparent to clients: same JSON, same status
# codes, negotiated via the client's Accept-Encoding header.
app.add_middleware(GZipMiddleware, minimum_size=1000)

register_exception_handlers(app)
app.include_router(api_router)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok", "service": settings.service_name}


@app.get("/healthz", tags=["Health"])
async def liveness_check():
    """Liveness probe: process is up and able to handle a request at all.
    Deliberately does NOT check dependencies (DB/Redis) - a dependency outage
    should not cause an orchestrator to kill and restart a healthy process
    (that would just cause a restart loop). Additive: does not change the
    existing GET /health route or its response."""
    return {"status": "alive", "service": settings.service_name}


@app.get("/readyz", tags=["Health"])
async def readiness_check():
    """Readiness probe: process is up AND its critical dependencies (DB,
    Redis) are reachable, so an orchestrator should route traffic to it.
    Additive new route; does not change GET /health."""
    checks = {"database": "unknown", "redis": "unknown"}
    healthy = True

    try:
        async with engine.connect() as conn:
            await conn.execute(sa.text("SELECT 1"))
        checks["database"] = "ok"
    except Exception as exc:  # noqa: BLE001 - readiness probe must not raise
        checks["database"] = f"error: {exc.__class__.__name__}"
        healthy = False

    try:
        await redis_client.ping()
        checks["redis"] = "ok"
    except Exception as exc:  # noqa: BLE001 - readiness probe must not raise
        checks["redis"] = f"error: {exc.__class__.__name__}"
        healthy = False

    status_code = 200 if healthy else 503
    return JSONResponse(
        status_code=status_code,
        content={"status": "ready" if healthy else "not_ready", "checks": checks},
    )
