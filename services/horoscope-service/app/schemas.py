import uuid

from pydantic import BaseModel, ConfigDict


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
