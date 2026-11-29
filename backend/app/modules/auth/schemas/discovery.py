import uuid
from datetime import date, datetime

from pydantic import BaseModel, field_validator

from app.modules.auth.schemas.profile import normalize_media_url


class MatchItem(BaseModel):
    """Card-sized view of an opposite-type profile for the member dashboard,
    search results, visitors and mutual matches (see DiscoveryService).
    Contact details and family/income specifics are deliberately absent —
    those come from GET /profiles/{id}/browse once an interest is accepted."""

    id: uuid.UUID
    profile_code: str
    profile_type: str
    name: str
    age: int | None
    height: str | None
    highest_qualification: str | None
    occupation: str | None
    annual_income: str | None
    location: str | None
    district: str | None
    state: str | None
    religion: str | None
    community: str | None
    caste: str | None
    mother_tongue: str | None
    marital_status: str | None
    rasi: str | None
    nakshatra: str | None
    compatibility: int
    is_selfie_verified: bool
    photo_url: str | None
    photo_locked: bool
    is_online: bool
    last_active_at: datetime | None
    created_at: datetime
    added_on: str
    # Section-specific extras
    interest_id: uuid.UUID | None = None
    # Search results: the viewer's interest with this profile, if any.
    interest_status: str | None = None  # none | pending | accepted | declined | withdrawn
    interest_direction: str | None = None  # sent | received
    # Only set once an interest is accepted (for the Message link).
    user_id: uuid.UUID | None = None
    matched_at: datetime | None = None
    viewed_at: datetime | None = None
    view_count: int | None = None

    @field_validator("photo_url")
    @classmethod
    def _normalize(cls, value: str | None) -> str | None:
        return normalize_media_url(value)


class RecommendationsResponse(BaseModel):
    preference_filtered: bool
    items: list[MatchItem]


class DashboardStatsResponse(BaseModel):
    new_matches: int
    interests_received: int
    interests_sent: int
    mutual_matches: int
    profile_visitors_week: int
    photo_requests_pending: int
    profile_completion: int


class SearchResponse(BaseModel):
    items: list[MatchItem]
    total: int
    page: int
    page_size: int


class RangeOption(BaseModel):
    min: int | None
    max: int | None


class SearchOptionsResponse(BaseModel):
    """Distinct values that actually exist among the approved profiles the
    viewer can see (opposite type) — the search filter dropdowns."""

    religion: list[str]
    caste: list[str]
    mother_tongue: list[str]
    marital_status: list[str]
    education: list[str]
    occupation: list[str]
    state: list[str]
    district: list[str]
    rasi: list[str]
    nakshatra: list[str]
    age: RangeOption
    height_cm: RangeOption
    total_profiles: int


class InterestState(BaseModel):
    status: str  # none | pending | accepted | declined | withdrawn
    id: uuid.UUID | None = None
    direction: str | None = None  # sent | received
    message: str | None = None


class MemberProfileView(MatchItem):
    """GET /profiles/{id}/browse — the member-facing profile page. Contact
    and family fields are null until an interest is accepted (`locked`);
    photos/horoscope fields follow the target's privacy switches."""

    is_self: bool
    # Preference checks this member passes for the viewer, strongest first
    # (see discovery_service.match_checks). Empty on the viewer's own profile.
    match_highlights: list[str] = []
    locked: bool
    photo_visible: bool
    horoscope_visible: bool
    photos: list[str]
    user_id: uuid.UUID | None
    about_me: str | None
    hobbies: str | None
    weight: str | None
    sub_caste: str | None
    gothram: str | None
    college: str | None
    university: str | None
    company: str | None
    designation: str | None
    work_location: str | None
    family_type: str | None
    family_status: str | None
    native_place: str | None
    brothers_count: int | None
    sisters_count: int | None
    partner_age_range: str | None
    partner_height: str | None
    partner_education: str | None
    partner_occupation: str | None
    partner_community: str | None
    partner_religion: str | None
    partner_marital_status: str | None
    partner_country: str | None
    partner_state: str | None
    completion_percent: int
    lagnam: str | None
    birth_time: str | None
    birth_place: str | None
    horoscope_pdf_url: str | None
    date_of_birth: date | None
    mobile_number: str | None
    alternate_mobile: str | None
    email: str | None
    address: str | None
    pincode: str | None
    father_name: str | None
    mother_name: str | None
    father_occupation: str | None
    mother_occupation: str | None
    interest: InterestState
    photo_access_status: str | None
    horoscope_access_status: str | None

    @field_validator("photos")
    @classmethod
    def _normalize_photos(cls, value: list[str]) -> list[str]:
        return [normalize_media_url(v) or v for v in value]

    @field_validator("horoscope_pdf_url")
    @classmethod
    def _normalize_pdf(cls, value: str | None) -> str | None:
        return normalize_media_url(value)
