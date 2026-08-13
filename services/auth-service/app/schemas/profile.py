import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

PROFILE_TYPES = ("bride", "groom")
PROFILE_STATUSES = ("pending_approval", "approved", "rejected")


class ProfileCreateRequest(BaseModel):
    profile_type: str = Field(pattern="^(bride|groom)$")

    # Login credential for the profile owner's own account (role "user") —
    # see ProfileService.create. Required: a profile with no way to log in
    # and view/manage itself isn't useful to the person it represents.
    password: str = Field(min_length=8, max_length=128)

    # Basic information
    name: str = Field(min_length=1, max_length=150)
    date_of_birth: date | None = None
    height: str | None = Field(default=None, max_length=20)
    weight: str | None = Field(default=None, max_length=20)
    marital_status: str | None = Field(default=None, max_length=30)
    mother_tongue: str | None = Field(default=None, max_length=50)
    religion: str | None = Field(default=None, max_length=50)
    caste: str | None = Field(default=None, max_length=50)
    sub_caste: str | None = Field(default=None, max_length=50)
    gothram: str | None = Field(default=None, max_length=50)
    rasi: str | None = Field(default=None, max_length=50)
    nakshatra: str | None = Field(default=None, max_length=50)

    # Contact
    mobile_number: str | None = Field(default=None, max_length=20)
    alternate_mobile: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=500)
    state: str | None = Field(default=None, max_length=100)
    pincode: str | None = Field(default=None, max_length=10)

    # Education & career
    highest_qualification: str | None = Field(default=None, max_length=150)
    college: str | None = Field(default=None, max_length=150)
    university: str | None = Field(default=None, max_length=150)
    occupation: str | None = Field(default=None, max_length=150)
    company: str | None = Field(default=None, max_length=150)
    designation: str | None = Field(default=None, max_length=150)
    annual_income: str | None = Field(default=None, max_length=50)
    work_location: str | None = Field(default=None, max_length=150)

    # Family
    father_name: str | None = Field(default=None, max_length=150)
    mother_name: str | None = Field(default=None, max_length=150)
    father_occupation: str | None = Field(default=None, max_length=150)
    mother_occupation: str | None = Field(default=None, max_length=150)
    brothers_count: int | None = None
    sisters_count: int | None = None
    family_type: str | None = Field(default=None, max_length=30)
    family_status: str | None = Field(default=None, max_length=30)
    native_place: str | None = Field(default=None, max_length=150)

    # Partner preference
    partner_age_range: str | None = Field(default=None, max_length=20)
    partner_height: str | None = Field(default=None, max_length=30)
    partner_education: str | None = Field(default=None, max_length=150)
    partner_occupation: str | None = Field(default=None, max_length=150)
    partner_community: str | None = Field(default=None, max_length=50)
    partner_religion: str | None = Field(default=None, max_length=50)
    partner_marital_status: str | None = Field(default=None, max_length=30)
    partner_country: str | None = Field(default=None, max_length=100)
    partner_state: str | None = Field(default=None, max_length=100)

    # Only honored when the creating admin is unscoped (no community/district/
    # place of their own) — see ProfileService.create. A scoped admin's own
    # values always win, regardless of what's submitted here.
    community: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)
    place: str | None = Field(default=None, max_length=100)


class ProfileUpdateRequest(BaseModel):
    """All fields optional — PATCH semantics, only submitted fields change.
    community/district/place and profile_type are intentionally absent: scope
    is fixed at creation and isn't editable via this endpoint."""

    name: str | None = Field(default=None, min_length=1, max_length=150)
    status: str | None = Field(default=None, pattern="^(pending_approval|approved|rejected)$")
    date_of_birth: date | None = None
    height: str | None = Field(default=None, max_length=20)
    weight: str | None = Field(default=None, max_length=20)
    marital_status: str | None = Field(default=None, max_length=30)
    mother_tongue: str | None = Field(default=None, max_length=50)
    religion: str | None = Field(default=None, max_length=50)
    caste: str | None = Field(default=None, max_length=50)
    sub_caste: str | None = Field(default=None, max_length=50)
    gothram: str | None = Field(default=None, max_length=50)
    rasi: str | None = Field(default=None, max_length=50)
    nakshatra: str | None = Field(default=None, max_length=50)
    mobile_number: str | None = Field(default=None, max_length=20)
    alternate_mobile: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=500)
    state: str | None = Field(default=None, max_length=100)
    pincode: str | None = Field(default=None, max_length=10)
    highest_qualification: str | None = Field(default=None, max_length=150)
    college: str | None = Field(default=None, max_length=150)
    university: str | None = Field(default=None, max_length=150)
    occupation: str | None = Field(default=None, max_length=150)
    company: str | None = Field(default=None, max_length=150)
    designation: str | None = Field(default=None, max_length=150)
    annual_income: str | None = Field(default=None, max_length=50)
    work_location: str | None = Field(default=None, max_length=150)
    father_name: str | None = Field(default=None, max_length=150)
    mother_name: str | None = Field(default=None, max_length=150)
    father_occupation: str | None = Field(default=None, max_length=150)
    mother_occupation: str | None = Field(default=None, max_length=150)
    brothers_count: int | None = None
    sisters_count: int | None = None
    family_type: str | None = Field(default=None, max_length=30)
    family_status: str | None = Field(default=None, max_length=30)
    native_place: str | None = Field(default=None, max_length=150)
    partner_age_range: str | None = Field(default=None, max_length=20)
    partner_height: str | None = Field(default=None, max_length=30)
    partner_education: str | None = Field(default=None, max_length=150)
    partner_occupation: str | None = Field(default=None, max_length=150)
    partner_community: str | None = Field(default=None, max_length=50)
    partner_religion: str | None = Field(default=None, max_length=50)
    partner_marital_status: str | None = Field(default=None, max_length=30)
    partner_country: str | None = Field(default=None, max_length=100)
    partner_state: str | None = Field(default=None, max_length=100)


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_code: str
    profile_type: str
    status: str
    created_by: uuid.UUID | None
    community: str | None
    district: str | None
    place: str | None
    name: str
    date_of_birth: date | None
    height: str | None
    weight: str | None
    marital_status: str | None
    mother_tongue: str | None
    religion: str | None
    caste: str | None
    sub_caste: str | None
    gothram: str | None
    rasi: str | None
    nakshatra: str | None
    mobile_number: str | None
    alternate_mobile: str | None
    email: str | None
    address: str | None
    state: str | None
    pincode: str | None
    highest_qualification: str | None
    college: str | None
    university: str | None
    occupation: str | None
    company: str | None
    designation: str | None
    annual_income: str | None
    work_location: str | None
    father_name: str | None
    mother_name: str | None
    father_occupation: str | None
    mother_occupation: str | None
    brothers_count: int | None
    sisters_count: int | None
    family_type: str | None
    family_status: str | None
    native_place: str | None
    partner_age_range: str | None
    partner_height: str | None
    partner_education: str | None
    partner_occupation: str | None
    partner_community: str | None
    partner_religion: str | None
    partner_marital_status: str | None
    partner_country: str | None
    partner_state: str | None
    created_at: datetime
    updated_at: datetime


class ProfileListItem(BaseModel):
    """Trimmed shape for list views — the full ProfileResponse is ~50 fields,
    which is unnecessary payload for a table/grid listing."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_code: str
    profile_type: str
    status: str
    name: str
    mobile_number: str | None
    email: str | None
    community: str | None
    district: str | None
    place: str | None
    religion: str | None
    occupation: str | None
    date_of_birth: date | None
    state: str | None
    created_at: datetime


class ProfileStatsResponse(BaseModel):
    total: int
    bride: int
    groom: int
