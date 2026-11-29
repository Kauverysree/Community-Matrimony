import uuid

from pydantic import BaseModel, ConfigDict


class PartnerPreferenceRequest(BaseModel):
    age_min: int | None = None
    age_max: int | None = None
    height_min: str | None = None
    height_max: str | None = None
    communities: list[str] | None = None
    educations: list[str] | None = None
    professions: list[str] | None = None
    locations: list[str] | None = None
    marital_statuses: list[str] | None = None
    lifestyle: str | None = None
    food_preference: str | None = None


class PartnerPreferenceResponse(PartnerPreferenceRequest):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    profile_id: uuid.UUID
