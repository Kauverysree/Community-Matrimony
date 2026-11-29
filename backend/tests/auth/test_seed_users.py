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


def test_demo_mode_logins_use_username_as_password(monkeypatch):
    monkeypatch.setattr(settings, "environment", "staging")
    monkeypatch.setattr(settings, "seed_demo_users", True)
    monkeypatch.setattr(settings, "bootstrap_admin_email", "superadmin")
    monkeypatch.setattr(settings, "bootstrap_admin_password", "a-generated-secret")
    users = {u["email"]: u for u in seed.seeded_users()}
    assert set(users) == {"superadmin", "admin", "communityadmin", "bride", "groom"}
    for email, user in users.items():
        assert user["password"] == email  # bootstrap password never overrides demo mode
        assert user["sync_password"] is True
    assert users["communityadmin"]["fields"]["community"] == "Iyer"


def test_development_adds_a_community_admin_login(monkeypatch):
    emails = _emails(monkeypatch, environment="development", seed_demo_users=False,
                     bootstrap_admin_email="", bootstrap_admin_password="")
    assert "communityadmin" in emails
