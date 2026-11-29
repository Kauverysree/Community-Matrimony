from app.modules.auth.core.config import settings
from app.modules.auth.db import seed


def _emails(monkeypatch, **overrides) -> list[str]:
    for key, value in overrides.items():
        monkeypatch.setattr(settings, key, value)
    return [u["email"] for u in seed.seeded_users()]


def test_production_seeds_no_demo_logins(monkeypatch):
    emails = _emails(monkeypatch, environment="production", seed_demo_users=False,
                     bootstrap_admin_email="", bootstrap_admin_password="")
    assert emails == []


def test_production_seeds_only_the_bootstrap_admin(monkeypatch):
    emails = _emails(monkeypatch, environment="production", seed_demo_users=False,
                     bootstrap_admin_email="owner@example.com", bootstrap_admin_password="s3cret-pass")
    assert emails == ["owner@example.com"]


def test_bootstrap_admin_needs_a_password(monkeypatch):
    emails = _emails(monkeypatch, environment="production", seed_demo_users=False,
                     bootstrap_admin_email="owner@example.com", bootstrap_admin_password="")
    assert emails == []


def test_development_keeps_demo_logins(monkeypatch):
    emails = _emails(monkeypatch, environment="development", seed_demo_users=False,
                     bootstrap_admin_email="", bootstrap_admin_password="")
    assert {"superadmin", "admin", "bride", "groom"} <= set(emails)


def test_demo_logins_can_be_forced_on(monkeypatch):
    emails = _emails(monkeypatch, environment="production", seed_demo_users=True,
                     bootstrap_admin_email="", bootstrap_admin_password="")
    assert "bride" in emails
