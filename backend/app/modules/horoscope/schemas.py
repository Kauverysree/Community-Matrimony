import base64
import binascii
import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


class RasiResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    rasi_name: str
    description: str | None
    compatibility: list[str]


class NakshatraResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nakshatra_name: str
    rasi: str | None
    description: str | None
    lucky_number: int | None
    lucky_color: str | None


class HoroscopeGenerateRequest(BaseModel):
    bride_id: uuid.UUID
    groom_id: uuid.UUID
    bride_rasi: str | None = None
    groom_rasi: str | None = None


class HoroscopeCompatibilityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    bride_id: uuid.UUID
    groom_id: uuid.UUID
    bride_rasi: str | None
    groom_rasi: str | None
    compatibility_score: int
    analysis: str | None


# --- Horoscope Preview template (Admin/Super Admin editor + bride/groom preview) ---

# 2 MB decoded-image ceiling — a logo/header image is small compared to a
# selfie capture (see auth-service's 5MB MAX_SELFIE_BYTES), so a tighter
# bound is appropriate here.
MAX_LOGO_BYTES = 2 * 1024 * 1024
_LOGO_DATA_URL_PREFIXES = ("data:image/png;base64,", "data:image/jpeg;base64,", "data:image/jpg;base64,")


def decode_logo_data_url(data_url: str) -> bytes:
    prefix = next((p for p in _LOGO_DATA_URL_PREFIXES if data_url.startswith(p)), None)
    if prefix is None:
        raise ValueError("image_base64 must be a data:image/png or data:image/jpeg base64 data URL")
    try:
        raw = base64.b64decode(data_url[len(prefix):], validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("image_base64 is not valid base64 image data") from exc
    if not raw:
        raise ValueError("image_base64 is empty")
    if len(raw) > MAX_LOGO_BYTES:
        raise ValueError("image_base64 exceeds the 2MB limit")
    return raw


class HoroscopeTemplateColors(BaseModel):
    primary: str = "#6b2f38"
    accent: str = "#c2707a"
    border: str = "#a85862"
    panelBg: str = "#fdf2f4"


class HoroscopeTemplateFieldLabels(BaseModel):
    name: str = "Name"
    gender: str = "Gender"
    dob: str = "Date of Birth"
    birthTime: str = "Time of Birth"
    birthPlace: str = "Place"
    star: str = "Star / Pada"
    rasi: str = "Rasi"
    lagnam: str = "Lagna"
    gothram: str = "Gothram"


class HoroscopeTemplateSectionVisibility(BaseModel):
    showBirthTime: bool = True
    showBirthPlace: bool = True
    showLagnam: bool = True
    showGothram: bool = True
    showHoroscopePdfLink: bool = True


class HoroscopeTemplateConfig(BaseModel):
    """Everything an Admin/Super Admin can configure about the horoscope
    preview template. Stored as-is in HoroscopeTemplate.config (JSONB)."""

    title: str = "Community Matrimony"
    subtitle: str = "Horoscope Chart"
    contactLine: str | None = None
    logoUrl: str | None = None
    colors: HoroscopeTemplateColors = Field(default_factory=HoroscopeTemplateColors)
    fontFamily: str = "display"
    fieldLabels: HoroscopeTemplateFieldLabels = Field(default_factory=HoroscopeTemplateFieldLabels)
    sectionVisibility: HoroscopeTemplateSectionVisibility = Field(
        default_factory=HoroscopeTemplateSectionVisibility
    )
    footerText: str | None = None


class HoroscopeTemplateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    template_code: str
    label: str
    config: dict[str, Any]
    is_default: bool
    is_active: bool
    updated_at: datetime


class HoroscopeTemplateUpdateRequest(BaseModel):
    config: HoroscopeTemplateConfig


class LogoUploadRequest(BaseModel):
    image_base64: str = Field(min_length=1)

    @field_validator("image_base64")
    @classmethod
    def _validate_image(cls, value: str) -> str:
        decode_logo_data_url(value)
        return value


class LogoUploadResponse(BaseModel):
    logo_url: str
