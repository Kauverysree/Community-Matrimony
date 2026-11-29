import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.modules.chat.api.v1.router import api_router
from app.modules.chat.core.config import settings, validate_production_secrets
from app.modules.chat.core.exceptions import register_exception_handlers
from app.modules.chat.core.logging import configure_logging, get_logger
from app.modules.chat.core.redis import redis_client, redis_pubsub_client
from app.modules.chat.db.base import Base
from app.modules.chat.db.session import engine
from app.modules.chat.models import conversation, message  # noqa: F401 - registers models on Base.metadata
from app.modules.chat.ws.chat_ws import router as ws_router
from app.modules.chat.ws.connection_manager import connection_manager
from app.modules.chat.ws.relay import relay_redis_events_to_local_sockets

configure_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_production_secrets()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # One relay task per instance: subscribes to the shared Redis channel and
    # re-dispatches events to whichever locally-held WebSocket connections
    # are the intended targets (plan section 19, multi-instance support).
    relay_task = asyncio.create_task(
        relay_redis_events_to_local_sockets(redis_pubsub_client, connection_manager, redis_client)
    )
    logger.info("chat-service started, WebSocket relay task running")
    yield
    relay_task.cancel()
    try:
        await relay_task
    except asyncio.CancelledError:
        pass
    await engine.dispose()
    await redis_client.aclose()
    await redis_pubsub_client.aclose()


app = FastAPI(
    title="Community Matrimony - Chat Service",
    description="Independent microservice owning 1-to-1 chat data (conversations, messages) and its own database.",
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

register_exception_handlers(app)

app.include_router(api_router)
app.include_router(ws_router)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok", "service": settings.service_name}
