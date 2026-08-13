import pytest

import app.main


@pytest.mark.asyncio
async def test_lifespan_seeds_default_roles(monkeypatch):
    calls: list[str] = []

    async def fake_seed() -> None:
        calls.append("seed")

    monkeypatch.setattr(app.main, "seed", fake_seed, raising=False)

    async with app.main.lifespan(app.main.app):
        pass

    assert calls == ["seed"]
