import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class ProfileBase(BaseModel):
    name: str
    date_of_birth: date | None = None
    height: str | None = None
    weight: str | None = None
    marital_status: str | None = None
    mother_tongue: str | None = None
    religion: str | None = None
    caste: str | None = None
    sub_caste: str | None = None
    gothram: str | None = None
    rasi: str | None = None
    nakshatra: str | None = None

    mobile_number: str | None = None
    alternate_mobile: str | None = None
    email: str | None = None
    address: str | None = None
    state: str | None = None
    pincode: str | None = None

    highest_qualification: str | None = None
    college: str | None = None
    university: str | None = None
    occupation: str | None = None
    company: str | None = None
    designation: str | None = None
    annual_income: str | None = None
    work_location: str | None = None

    father_name: str | None = None
    mother_name: str | None = None
    father_occupation: str | None = None
    mother_occupation: str | None = None
    brothers_count: int | None = None
    sisters_count: int | None = None
    family_type: str | None = None
    family_status: str | None = None
    native_place: str | None = None

    partner_age_range: str | None = None
    partner_height: str | None = None
    partner_education: str | None = None
    partner_occupation: str | None = None
    partner_community: str | None = None
    partner_religion: str | None = None
    partner_marital_status: str | None = None
    partner_country: str | None = None
    partner_state: str | None = None


class ProfileCreateRequest(ProfileBase):
    # Login credential fields for the profile owner's account, created via
    # the User Service (see ProfileService.create in profile_service.py).
    # Callers that already created the owner account themselves (e.g. the
    # User Service forwarding a profile it just authored) pass user_id
    # instead and omit password.
    password: str | None = None
    user_id: uuid.UUID | None = None
    community: str | None = None
    district: str | None = None
    place: str | None = None


class ProfileUpdateRequest(BaseModel):
    """All fields optional — PATCH semantics, only provided fields are applied."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    date_of_birth: date | None = None
    height: str | None = None
    weight: str | None = None
    marital_status: str | None = None
    mother_tongue: str | None = None
    religion: str | None = None
    caste: str | None = None
    sub_caste: str | None = None
    gothram: str | None = None
    rasi: str | None = None
    nakshatra: str | None = None
    mobile_number: str | None = None
    alternate_mobile: str | None = None
    email: str | None = None
    address: str | None = None
    state: str | None = None
    pincode: str | None = None
    highest_qualification: str | None = None
    college: str | None = None
    university: str | None = None
    occupation: str | None = None
    company: str | None = None
    designation: str | None = None
    annual_income: str | None = None
    work_location: str | None = None
    father_name: str | None = None
    mother_name: str | None = None
    father_occupation: str | None = None
    mother_occupation: str | None = None
    brothers_count: int | None = None
    sisters_count: int | None = None
    family_type: str | None = None
    family_status: str | None = None
    native_place: str | None = None
    partner_age_range: str | None = None
    partner_height: str | None = None
    partner_education: str | None = None
    partner_occupation: str | None = None
    partner_community: str | None = None
    partner_religion: str | None = None
    partner_marital_status: str | None = None
    partner_country: str | None = None
    partner_state: str | None = None
    status: str | None = None


class ProfileListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_code: str
    status: str
    name: str
    mobile_number: str | None
    email: str | None
    community: str | None
    district: str | None
    place: str | None
    religion: str | None
    occupation: str | None
    created_at: datetime


class ProfileResponse(ProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_code: str
    status: str
    community: str | None
    district: str | None
    place: str | None
    profile_picture_url: str | None
    cover_photo_url: str | None
    biodata_pdf_url: str | None
    horoscope_pdf_url: str | None
    created_by: uuid.UUID | None
    updated_by: uuid.UUID | None
    user_id: uuid.UUID | None
    created_at: datetime
    updated_at: datetime


class ProfileStatsResponse(BaseModel):
    total: int
    pending_approval: int
    approved: int
    rejected: int
