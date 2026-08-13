import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserRegisterRequest(BaseModel):
    email: EmailStr
    phone: str | None = Field(default=None, min_length=7, max_length=20)
    password: str = Field(min_length=8, max_length=128)


class CreateScopedAdminRequest(BaseModel):
    """Payload for POST /auth/admin — a super admin creating a community/
    location-scoped admin account. Scope fields are required: an admin
    created through this flow always has one, unlike a regular user."""

    email: EmailStr
    phone: str | None = Field(default=None, min_length=7, max_length=20)
    password: str = Field(min_length=8, max_length=128)
    community: str = Field(min_length=1, max_length=100)
    district: str = Field(min_length=1, max_length=100)
    place: str = Field(min_length=1, max_length=100)
    full_name: str = Field(min_length=1, max_length=150)
    username: str = Field(min_length=3, max_length=50)
    religion: str = Field(min_length=1, max_length=100)
    sub_community: str = Field(min_length=1, max_length=100)
    office_code: str | None = Field(default=None, max_length=50)
    office_name: str | None = Field(default=None, max_length=150)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    # Deliberately `str`, not `EmailStr`: this is an output schema for rows
    # that are already persisted. A handful of legacy/dev-seeded rows (e.g.
    # email="dev") predate EmailStr validation on the write path and would
    # otherwise fail serialization and 500 the entire list for every caller.
    # Every write path (register, login, create_scoped_admin) still validates
    # email strictly via its own Request schema — this only relaxes the read side.
    email: str
    phone: str | None
    is_active: bool
    is_email_verified: bool
    is_phone_verified: bool
    created_at: datetime
    roles: list[str] = Field(default_factory=list)
    community: str | None = None
    district: str | None = None
    place: str | None = None
    full_name: str | None = None
    username: str | None = None
    religion: str | None = None
    sub_community: str | None = None
    office_code: str | None = None
    office_name: str | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class SetUserActiveRequest(BaseModel):
    is_active: bool
