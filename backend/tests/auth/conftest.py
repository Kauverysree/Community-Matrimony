import uuid

import fakeredis.aioredis
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.modules.auth.db.base import Base
from app.modules.auth.db.session import get_db
from app.modules.auth.core.redis import get_redis
import app.modules.auth.models  # noqa: F401 - registers all model classes on Base.metadata

TEST_DATABASE_URL = "sqlite+aiosqlite://"

# Per-test engine/sessionmaker (function-scoped), not a module-level
# singleton: aiosqlite pins its connection to the event loop it was created
# on, and pytest-asyncio gives each test function its own event loop, so a
# shared engine across tests intermittently loses its schema ("no such
# table") when the loop changes between tests. A fresh engine per test avoids
# that class of flake entirely.


@pytest_asyncio.fixture
async def test_engine():
    engine = create_async_engine(
        TEST_DATABASE_URL, poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture
async def session_factory(test_engine):
    return async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)


@pytest_asyncio.fixture
async def db_session(session_factory):
    async with session_factory() as session:
        yield session


@pytest.fixture(autouse=True)
def _hermetic_media_storage(tmp_path):
    """Never let a test touch real S3 (even if .env has AWS keys) or the
    repo's media/ folder: every test gets its own temp LocalStorage.
    tests/test_media.py swaps in moto-backed S3 where it needs S3."""
    from app.modules.auth.media import storage as storage_module

    storage_module.set_storage_override(storage_module.LocalStorage(tmp_path / "media-default"))
    yield
    storage_module.set_storage_override(None)


@pytest.fixture
def fake_redis():
    return fakeredis.aioredis.FakeRedis(decode_responses=True)


@pytest_asyncio.fixture
async def client(session_factory, fake_redis):
    # Import app lazily so module-level `settings` / `redis_client`
    # singletons are only touched once fixtures are ready.
    from app.modules.auth.main import app

    async def _get_test_db():
        async with session_factory() as session:
            yield session

    async def _get_fake_redis():
        yield fake_redis

    app.dependency_overrides[get_db] = _get_test_db
    app.dependency_overrides[get_redis] = _get_fake_redis

    # sqladmin's ModelViews are bound to the production engine at mount time
    # (see app/core/admin.py) with no per-request override hook, but the
    # admin login/auth DB lookups go through a swappable session_factory —
    # point it at this test's in-memory DB the same way get_db is overridden
    # above, and restore it after so tests don't leak state to each other.
    original_admin_session_factory = app.state.admin_auth_backend.session_factory
    app.state.admin_auth_backend.session_factory = session_factory

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        ac.session_factory = session_factory  # exposed for tests that need direct DB access
        yield ac

    app.dependency_overrides.clear()
    app.state.admin_auth_backend.session_factory = original_admin_session_factory


def unique_email() -> str:
    return f"test-{uuid.uuid4().hex[:12]}@example.com"


def unique_username() -> str:
    return f"admin_{uuid.uuid4().hex[:10]}"


async def seed_role(client, name: str, description: str | None = None) -> None:
    """Test helper: production seeds an 'admin' role via app/db/seed.py; the
    in-memory test DB starts empty, so tests that exercise admin-role
    assignment must seed it themselves. Uses the same session_factory the
    `client` fixture wired up, so it targets the same in-memory DB/connection."""
    from app.modules.auth.models.role import Role

    async with client.session_factory() as session:
        session.add(Role(name=name, description=description))
        await session.commit()
