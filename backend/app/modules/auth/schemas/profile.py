import base64
import binascii
import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

from app.modules.auth.media.urls import resolve_media_url

PROFILE_TYPES = ("bride", "groom")
PROFILE_STATUSES = ("pending_approval", "approved", "rejected")
SELFIE_STATUSES = ("pending_review", "approved", "rejected")

# 10 MB decoded-image ceiling for a verification selfie. The web app sends
# an HD (up to 2560px) WebP/JPEG capture — see SelfieCapture.tsx /
# lib/media/compress.ts — which is typically 300KB-1.5MB; the server then
# re-encodes it into sm/md/lg renditions (app/media/processing.py).
MAX_SELFIE_BYTES = 10 * 1024 * 1024
_SELFIE_DATA_URL_PREFIXES = (
    "data:image/jpeg;base64,",
    "data:image/jpg;base64,",
    "data:image/webp;base64,",
    "data:image/png;base64,",
)


def decode_selfie_data_url(data_url: str) -> bytes:
    """Shared by the request validator (size/format check) and
    ProfileService (actually storing the capture) so both agree on what
    counts as a valid capture. The real content check (is it an image at
    all?) happens in app/media/processing.py when the bytes are decoded."""
    prefix = next((p for p in _SELFIE_DATA_URL_PREFIXES if data_url.startswith(p)), None)
    if prefix is None:
        raise ValueError("selfie_base64 must be a base64 data URL of a JPEG, WEBP or PNG image (see SelfieCapture.tsx)")
    try:
        raw = base64.b64decode(data_url[len(prefix):], validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("selfie_base64 is not valid base64 image data") from exc
    if not raw:
        raise ValueError("selfie_base64 is empty")
    if len(raw) > MAX_SELFIE_BYTES:
        raise ValueError("selfie_base64 exceeds the 10MB limit")
    return raw


# Gallery photos / horoscope uploads (Module 02). Same shape as the selfie
# data URL but PNG is allowed for gallery photos and PDF for horoscopes.
MAX_PHOTO_BYTES = 10 * 1024 * 1024
MAX_HOROSCOPE_BYTES = 8 * 1024 * 1024
MAX_GALLERY_PHOTOS = 8
_IMAGE_DATA_URL_PREFIXES = {
    "data:image/jpeg;base64,": "jpg",
    "data:image/jpg;base64,": "jpg",
    "data:image/png;base64,": "png",
    "data:image/webp;base64,": "webp",
}
_HOROSCOPE_DATA_URL_PREFIXES = {**_IMAGE_DATA_URL_PREFIXES, "data:application/pdf;base64,": "pdf"}


def decode_upload_data_url(data_url: str, *, kind: str) -> tuple[bytes, str]:
    """Validate + decode a base64 data URL for a gallery photo (`kind="photo"`)
    or a horoscope document (`kind="horoscope"`). Returns (bytes, extension)."""
    prefixes = _HOROSCOPE_DATA_URL_PREFIXES if kind == "horoscope" else _IMAGE_DATA_URL_PREFIXES
    limit = MAX_HOROSCOPE_BYTES if kind == "horoscope" else MAX_PHOTO_BYTES
    prefix = next((p for p in prefixes if data_url.startswith(p)), None)
    if prefix is None:
        allowed = "JPEG, PNG, WEBP or PDF" if kind == "horoscope" else "JPEG, PNG or WEBP"
        raise ValueError(f"Upload must be a base64 data URL of a {allowed} file")
    try:
        raw = base64.b64decode(data_url[len(prefix):], validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Upload is not valid base64 data") from exc
    if not raw:
        raise ValueError("Upload is empty")
    if len(raw) > limit:
        raise ValueError(f"Upload exceeds the {limit // (1024 * 1024)}MB limit")
    return raw, prefixes[prefix]


# Fields that count towards the server-computed completion percentage (see
# ProfileResponse.completion_percent), grouped by the section a member edits
# them in on /dashboard/my-profile. The same grouping decides which sections
# are ticked as complete there (ProfileResponse.completion_sections), so the
# percentage and the checklist can never disagree.
COMPLETION_SECTIONS: dict[str, tuple[str, ...]] = {
    "personal": (
        "date_of_birth", "height", "weight", "marital_status", "mother_tongue", "religion", "caste",
        "sub_caste", "gothram", "rasi", "nakshatra", "birth_time", "birth_place",
    ),
    "contact": ("mobile_number", "email", "address", "state", "pincode"),
    "education": (
        "highest_qualification", "college", "occupation", "company", "designation", "annual_income", "work_location",
    ),
    "family": (
        "father_name", "mother_name", "father_occupation", "mother_occupation", "family_type", "family_status",
        "native_place",
    ),
    "about": ("about_me", "hobbies"),
    "partner": (
        "partner_age_range", "partner_height", "partner_education", "partner_occupation", "partner_community",
        "partner_religion", "partner_marital_status",
    ),
    "photos": ("profile_picture_url", "selfie_url"),
}

COMPLETION_FIELDS: tuple[str, ...] = tuple(field for fields in COMPLETION_SECTIONS.values() for field in fields)


def _is_filled(source: object, field: str) -> bool:
    value = getattr(source, field, None)
    if value is None:
        return False
    return not (isinstance(value, str) and not value.strip())


def compute_completion_percent(source: object) -> int:
    filled = sum(1 for field in COMPLETION_FIELDS if _is_filled(source, field))
    return round(filled * 100 / len(COMPLETION_FIELDS))


def compute_completion_sections(source: object) -> dict[str, bool]:
    """Section key -> True when every field in that section is filled."""
    return {
        section: all(_is_filled(source, field) for field in fields)
        for section, fields in COMPLETION_SECTIONS.items()
    }


def normalize_media_url(url: str | None, variant: str = "md") -> str | None:
    """Every media URL in every response passes through here.

    * New media is stored as a ``media://`` ref and becomes a fresh, signed
      gateway URL (-> 302 to a presigned S3 GET). ``variant`` picks the
      default rendition (sm/md/lg); the frontend can swap the trailing
      segment to get another size (see apps/web/lib/media/url.ts).
    * Legacy rows (absolute /uploads URLs from before S3) keep the old
      behaviour: scheme/host rewritten to the current PUBLIC_BASE_URL.
    """
    return resolve_media_url(url, variant)


class ProfileCreateRequest(BaseModel):
    profile_type: str = Field(pattern="^(bride|groom)$")

    # Login credential for the profile owner's own account (role "user") —
    # see ProfileService.create. Required: a profile with no way to log in
    # and view/manage itself isn't useful to the person it represents.
    password: str = Field(min_length=8, max_length=128)

    # In-app camera capture (see SelfieCapture.tsx) — required so a profile
    # cannot reach the approval queue without a selfie on file. Validated
    # here (format/size) and decoded again in ProfileService.create to write
    # the actual file.
    selfie_base64: str = Field(min_length=1)

    @field_validator("selfie_base64")
    @classmethod
    def _validate_selfie(cls, value: str) -> str:
        decode_selfie_data_url(value)
        return value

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
    birth_time: str | None = Field(default=None, max_length=20)
    birth_place: str | None = Field(default=None, max_length=150)
    lagnam: str | None = Field(default=None, max_length=50)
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
    about_me: str | None = Field(default=None, max_length=2000)
    hobbies: str | None = Field(default=None, max_length=500)
    # Privacy controls (see Profile model comments).
    show_photos_to: str | None = Field(default=None, pattern="^(everyone|accepted_interests)$")
    hide_from_community: bool | None = None
    horoscope_requires_approval: bool | None = None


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
    birth_time: str | None
    birth_place: str | None
    lagnam: str | None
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
    about_me: str | None = None
    hobbies: str | None = None
    show_photos_to: str = "everyone"
    hide_from_community: bool = False
    horoscope_requires_approval: bool = True
    last_active_at: datetime | None = None
    profile_picture_url: str | None = None
    cover_photo_url: str | None = None
    horoscope_pdf_url: str | None = None
    biodata_pdf_url: str | None = None
    selfie_url: str | None
    is_selfie_verified: bool
    selfie_status: str
    selfie_verified_at: datetime | None
    selfie_rejection_reason: str | None = None
    created_at: datetime
    updated_at: datetime

    @computed_field  # type: ignore[prop-decorator]
    @property
    def completion_percent(self) -> int:
        """Server-side completion so every consumer (my-profile, dashboard
        cover, admin lists) shows the same number."""
        return compute_completion_percent(self)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def completion_sections(self) -> dict[str, bool]:
        """Which profile sections are fully filled (the my-profile checklist)."""
        return compute_completion_sections(self)

    @field_validator("selfie_url", "profile_picture_url", "cover_photo_url", "biodata_pdf_url")
    @classmethod
    def _normalize_media_urls(cls, value: str | None) -> str | None:
        return normalize_media_url(value)

    @field_validator("horoscope_pdf_url")
    @classmethod
    def _normalize_horoscope_url(cls, value: str | None) -> str | None:
        # Horoscope images open full-size; PDFs ignore the variant.
        return normalize_media_url(value, "lg")


class PhotoUploadRequest(BaseModel):
    """POST /profiles/me/photos — a gallery photo (JPEG/PNG/WEBP, <= 5MB)."""

    image_base64: str = Field(min_length=1)

    @field_validator("image_base64")
    @classmethod
    def _validate_image(cls, value: str) -> str:
        decode_upload_data_url(value, kind="photo")
        return value


class HoroscopeUploadRequest(BaseModel):
    """POST /profiles/me/horoscope — a horoscope PDF or image (<= 8MB)."""

    file_base64: str = Field(min_length=1)

    @field_validator("file_base64")
    @classmethod
    def _validate_file(cls, value: str) -> str:
        decode_upload_data_url(value, kind="horoscope")
        return value


class ProfilePhotoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_id: uuid.UUID
    url: str
    status: str
    is_primary: bool
    rejection_reason: str | None = None
    reviewed_at: datetime | None = None
    created_at: datetime

    @field_validator("url")
    @classmethod
    def _normalize_url(cls, value: str) -> str:
        return normalize_media_url(value)


class PhotoReviewRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=300)


class SelfieReviewRequest(BaseModel):
    """Optional body for POST /profiles/{id}/reject-selfie — the reason is
    shown to the member on My Profile and in the rejection notification."""

    reason: str | None = Field(default=None, max_length=300)


class PendingPhotoReviewItem(ProfilePhotoResponse):
    """Admin photo-approval queue row — the photo plus who it belongs to."""

    profile_code: str
    profile_name: str
    profile_type: str


class AccessRequestCreate(BaseModel):
    kind: str = Field(pattern="^(photo|horoscope)$")


class AccessRequestParty(BaseModel):
    id: uuid.UUID
    profile_code: str
    profile_type: str
    name: str
    photo_url: str | None = None

    @field_validator("photo_url")
    @classmethod
    def _normalize_url(cls, value: str | None) -> str | None:
        return normalize_media_url(value)


class AccessRequestResponse(BaseModel):
    id: uuid.UUID
    kind: str
    status: str
    created_at: datetime
    responded_at: datetime | None
    requester: AccessRequestParty
    target: AccessRequestParty


class AccessRequestRespond(BaseModel):
    accept: bool


class MediaStatsResponse(BaseModel):
    """Numbers for the tiles on /dashboard/photos-horoscope."""

    photo_requests_pending: int
    horoscope_requests_pending: int
    photos_uploaded: int
    photos_limit: int
    horoscope_uploaded: bool


class Base64ImageUploadRequest(BaseModel):
    """Shared by POST /profiles/me/photo and POST /profiles/me/selfie — same
    data-URL format/size rules as the mandatory create-time selfie capture."""

    image_base64: str = Field(min_length=1)

    @field_validator("image_base64")
    @classmethod
    def _validate_image(cls, value: str) -> str:
        decode_selfie_data_url(value)
        return value


class SelfieHistoryItem(BaseModel):
    """One past capture — see ProfileService.get_my_selfie_history, which
    derives this straight from files on disk rather than a DB table."""

    url: str
    captured_at: datetime

    @field_validator("url")
    @classmethod
    def _normalize_url(cls, value: str) -> str:
        return normalize_media_url(value)


class ProfileBrowseResponse(BaseModel):
    """Masked, name-only shape returned by GET /profiles/{id}/browse to any
    viewer who hasn't had their interest accepted by this profile yet — see
    ProfileService.browse. Deliberately excludes everything else (contact
    info, family details, income, photos, ...)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_code: str
    profile_type: str
    name: str
    user_id: uuid.UUID | None


class ProfileBrowseListItem(BaseModel):
    """Masked search-result shape for GET /profiles/browse — a member
    searching for someone to message needs just enough to show a result and
    start a chat (name + the auth-service user_id chat-service's
    conversations key off), not the ~50-field ProfileResponse."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_code: str
    profile_type: str
    name: str
    user_id: uuid.UUID | None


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
    selfie_url: str | None
    is_selfie_verified: bool
    selfie_status: str
    selfie_rejection_reason: str | None = None
    selfie_verified_at: datetime | None = None

    @field_validator("selfie_url")
    @classmethod
    def _normalize_selfie_url(cls, value: str | None) -> str | None:
        return normalize_media_url(value)


class ProfileStatsResponse(BaseModel):
    total: int
    bride: int
    groom: int


# --- Direct-to-S3 media uploads (app/api/v1/media.py) -----------------------

MEDIA_UPLOAD_PURPOSES = ("selfie", "gallery_photo", "profile_picture", "horoscope")


class MediaUploadIntentRequest(BaseModel):
    purpose: str = Field(pattern="^(selfie|gallery_photo|profile_picture|horoscope)$")
    content_type: str = Field(min_length=3, max_length=100)
    size: int = Field(gt=0)
    # Staff only: upload on behalf of a member profile (admin profile wizard).
    # Members always upload for their own profile; this is ignored for them.
    profile_id: uuid.UUID | None = None


class MediaUploadIntentResponse(BaseModel):
    upload_id: uuid.UUID
    method: str
    url: str
    fields: dict[str, str]
    max_bytes: int
    expires_in: int
    storage: str


class MediaAssetInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    purpose: str
    status: str
    mime_type: str | None
    width: int | None
    height: int | None
    bytes_total: int | None
    ref: str | None = Field(default=None, exclude=True)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def url(self) -> str | None:
        return normalize_media_url(self.ref, "lg" if self.purpose == "horoscope" else "md")


class MediaUploadCompleteResponse(BaseModel):
    asset: MediaAssetInfo
    # Exactly one of these is set, depending on the purpose.
    profile: ProfileResponse | None = None
    photo: ProfilePhotoResponse | None = None


class MediaConfigResponse(BaseModel):
    storage: str
    max_upload_mb: int
    max_document_mb: int
    image_variants: list[str]
