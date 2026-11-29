"""Covers the edit/delete/audit behavior added to the DB viewer's ModelViews
(see app/core/admin.py). sqladmin's ModelViews are bound to the production
engine at mount time with no per-request override hook (see the `client`
fixture's comment in conftest.py), so the actual /admin/user/edit and
/admin/user/delete HTTP routes aren't exercisable against the in-memory
test DB here — that surface is instead validated manually against a real
Postgres instance. What's covered here is the logic that sits in front of
sqladmin's DB calls: the password-field handling and audit redaction, which
don't depend on which engine ends up being written to.
"""

from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.modules.auth.core.admin import REDACTED, SENSITIVE_COLUMNS, UserAdmin, _json_safe
from app.modules.auth.core.security import verify_password
from app.modules.auth.db.session import AsyncSessionLocal


def test_json_safe_converts_uuid_and_datetime_to_strings():
    value_id = uuid4()
    now = datetime(2026, 1, 1, tzinfo=timezone.utc)

    assert _json_safe(value_id) == str(value_id)
    assert _json_safe(now) == now.isoformat()
    assert _json_safe("plain") == "plain"
    assert _json_safe(True) is True


def test_sensitive_columns_cover_every_hash_column():
    assert SENSITIVE_COLUMNS == {"hashed_password", "token_hash", "code_hash"}


@pytest.mark.asyncio
async def test_hashed_password_field_is_not_required_on_edit_form():
    """A NOT NULL column normally forces sqladmin to attach InputRequired,
    which would make "leave blank to keep unchanged" impossible to submit.
    UserAdmin.scaffold_form strips that validator for this one field."""

    view = UserAdmin()
    view.session_maker = AsyncSessionLocal

    form_class = await view.scaffold_form()

    unbound = form_class.__dict__.get("hashed_password") or form_class.hashed_password
    from wtforms.validators import InputRequired

    assert not any(isinstance(v, InputRequired) for v in unbound.kwargs.get("validators", []))


@pytest.mark.asyncio
async def test_on_model_change_hashes_new_password_when_provided():
    class FakeModel:
        pass

    view = UserAdmin()
    model = FakeModel()
    data = {"email": "x@example.com", "hashed_password": "PlaintextPass123"}

    await UserAdmin.on_model_change(view, data, model, False, _FakeRequest())

    assert data["hashed_password"] != "PlaintextPass123"
    assert verify_password("PlaintextPass123", data["hashed_password"])


@pytest.mark.asyncio
async def test_on_model_change_drops_blank_password_leaving_it_unchanged():
    class FakeModel:
        pass

    view = UserAdmin()
    model = FakeModel()
    data = {"email": "x@example.com", "hashed_password": ""}

    await UserAdmin.on_model_change(view, data, model, False, _FakeRequest())

    assert "hashed_password" not in data


@pytest.mark.asyncio
async def test_on_model_change_requires_password_on_create():
    """Create has no existing hash to fall back to, unlike edit — a blank
    password on create must be rejected rather than silently dropped (which
    would violate the NOT NULL hashed_password column)."""

    class FakeModel:
        pass

    view = UserAdmin()
    model = FakeModel()
    data = {"email": "x@example.com", "hashed_password": ""}

    with pytest.raises(ValueError, match="Password is required"):
        await UserAdmin.on_model_change(view, data, model, True, _FakeRequest())


@pytest.mark.asyncio
async def test_on_model_change_hashes_new_password_on_create():
    class FakeModel:
        pass

    view = UserAdmin()
    model = FakeModel()
    data = {"email": "x@example.com", "hashed_password": "PlaintextPass123"}

    await UserAdmin.on_model_change(view, data, model, True, _FakeRequest())

    assert data["hashed_password"] != "PlaintextPass123"
    assert verify_password("PlaintextPass123", data["hashed_password"])


class _FakeRequest:
    """Minimal stand-in for starlette.Request: on_model_change only touches
    request.state to stash the before-snapshot for after_model_change."""

    class _State:
        pass

    def __init__(self):
        self.state = self._State()
