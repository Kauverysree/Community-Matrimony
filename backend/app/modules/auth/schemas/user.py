import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

MINIMUM_REGISTRATION_AGE = 18


def _age_on(today: date, born: date) -> int:
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


class UserRegisterRequest(BaseModel):
    email: EmailStr
    phone: str | None = Field(default=None, min_length=7, max_length=20)
    password: str = Field(min_length=8, max_length=128)

    # --- Member self-registration (apps/web /register) ---
    # When profile_type is supplied the register flow also creates the
    # member's own Profile row (status pending_approval, owned by the new
    # user) so they land on /dashboard/my-profile straight after signing up.
    # All optional so the admin-side "create member login" form
    # (CreateMemberForm.tsx) can still register a bare login account.
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    profile_type: Literal["bride", "groom"] | None = None
    date_of_birth: date | None = None

    @field_validator("date_of_birth")
    @classmethod
    def _must_be_an_adult(cls, value: date | None) -> date | None:
        if value is None:
            return value
        if value > date.today():
            raise ValueError("Date of birth cannot be in the future")
        if _age_on(date.today(), value) < MINIMUM_REGISTRATION_AGE:
            raise ValueError(f"You must be at least {MINIMUM_REGISTRATION_AGE} years old to register")
        return value

    @model_validator(mode="after")
    def _profile_needs_a_name(self) -> "UserRegisterRequest":
        if self.profile_type and not self.full_name:
            raise ValueError("full_name is required when creating a bride/groom profile")
        return self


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
