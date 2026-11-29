import pytest

import app.modules.auth.main as auth_main


@pytest.mark.asyncio
async def test_lifespan_seeds_default_roles(monkeypatch):
    calls: list[str] = []

    async def fake_seed() -> None:
        calls.append("seed")

    monkeypatch.setattr(auth_main, "seed", fake_seed, raising=False)

    async with auth_main.lifespan(auth_main.app):
        pass

    assert calls == ["seed"]
