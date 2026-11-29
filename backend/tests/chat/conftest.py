import os
import tempfile
import uuid
from datetime import datetime, timedelta, timezone

import fakeredis.aioredis
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from jose import jwt
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool, StaticPool

import app.modules.chat.models  # noqa: F401 - registers all model classes on Base.metadata
from app.modules.chat.core.config import settings
from app.modules.chat.core.redis import get_redis
from app.modules.chat.db.base import Base
from app.modules.chat.db.session import get_db

TEST_DATABASE_URL = "sqlite+aiosqlite://"


@pytest_asyncio.fixture
async def test_engine():
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=StaticPool, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture
async def session_factory(test_engine):
    return async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)


@pytest.fixture
def fake_redis():
    return fakeredis.aioredis.FakeRedis(decode_responses=True)


@pytest_asyncio.fixture
async def client(session_factory, fake_redis):
    from app.modules.chat.main import app

    async def _get_test_db():
        async with session_factory() as session:
            yield session

    async def _get_fake_redis():
        yield fake_redis

    app.dependency_overrides[get_db] = _get_test_db
    app.dependency_overrides[get_redis] = _get_fake_redis

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        ac.session_factory = session_factory
        yield ac

    app.dependency_overrides.clear()


def make_access_token(user_id: uuid.UUID | None = None, *, roles: list[str] | None = None) -> tuple[str, str]:
    """Signs a real access token with the same shared secret chat-service
    verifies (settings.jwt_secret_key) — equivalent to a token minted by
    auth-service, no auth-service dependency needed in tests."""
    uid = str(user_id or uuid.uuid4())
    payload = {
        "sub": uid,
        "type": "access",
        "roles": roles or ["user"],
        "permissions": [],
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(hours=1),
        "jti": str(uuid.uuid4()),
    }
    token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return uid, token


def auth_headers(user_id: uuid.UUID | None = None) -> tuple[str, dict]:
    uid, token = make_access_token(user_id)
    return uid, {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def ws_session_factory():
    """A FILE-backed SQLite DB (not the in-memory StaticPool one `client`
    uses): Starlette's synchronous TestClient runs WebSocket traffic through
    its own background-thread event loop (an anyio portal), separate from
    pytest-asyncio's loop that created an in-memory engine — an in-memory
    aiosqlite connection is tied to the thread/loop that opened it, so
    reusing it from the portal thread silently opens a second, empty
    in-memory DB ("no such table" on the very next query). A real file has
    no such loop affinity, so every connection — regardless of which thread
    opens it — sees the same schema and rows."""
    fd, path = tempfile.mkstemp(suffix=".sqlite3")
    os.close(fd)
    engine = create_async_engine(f"sqlite+aiosqlite:///{path}", poolclass=NullPool)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    try:
        yield async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    finally:
        await engine.dispose()
        try:
            os.unlink(path)
        except PermissionError:
            # Windows only: a connection opened from the TestClient's own
            # background-thread portal (see ws_client below) can still be
            # closing its file handle in another thread at this point.
            # Harmless — it's a temp file, the OS will reclaim it.
            pass


@pytest_asyncio.fixture
async def ws_client(ws_session_factory, fake_redis):
    """A synchronous TestClient (needed for WebSocket support, which httpx's
    async client doesn't provide) wired to a file-backed test DB and
    fakeredis. The WS handler and relay task read
    app.db.session.AsyncSessionLocal / app.core.redis.redis_client as module
    attributes at call time (deliberately, see app/ws/chat_ws.py), so
    monkeypatching those attributes here is enough to redirect them —
    without needing FastAPI's dependency_overrides, which only apply to
    Depends()-injected REST parameters."""
    from starlette.testclient import TestClient

    import app.modules.chat.core.redis as redis_module
    import app.modules.chat.db.session as db_session_module
    from app.modules.chat.main import app
    from app.modules.chat.core.redis import get_redis
    from app.modules.chat.db.session import get_db

    original_session_local = db_session_module.AsyncSessionLocal
    original_redis_client = redis_module.redis_client

    db_session_module.AsyncSessionLocal = ws_session_factory
    redis_module.redis_client = fake_redis

    async def _get_test_db():
        async with ws_session_factory() as session:
            yield session

    async def _get_fake_redis():
        yield fake_redis

    app.dependency_overrides[get_db] = _get_test_db
    app.dependency_overrides[get_redis] = _get_fake_redis

    try:
        # Not used as a context manager: this deliberately skips the app's
        # lifespan (startup/shutdown), so the production relay background
        # task — which would otherwise try to reach the real Redis instance
        # — never starts. Tables are created directly by ws_session_factory
        # instead of lifespan's create_all.
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        db_session_module.AsyncSessionLocal = original_session_local
        redis_module.redis_client = original_redis_client
