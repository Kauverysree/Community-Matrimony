import uuid

from pydantic import BaseModel, ConfigDict


class ReligionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    description: str | None


class ReligionCreate(BaseModel):
    name: str
    description: str | None = None


class ReligionUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


class CommunityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    religion_id: uuid.UUID | None


class CommunityCreate(BaseModel):
    name: str
    religion_id: uuid.UUID | None = None


class CommunityUpdate(BaseModel):
    name: str | None = None
    religion_id: uuid.UUID | None = None


class DistrictResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    state: str | None


class DistrictCreate(BaseModel):
    name: str
    state: str | None = None


class DistrictUpdate(BaseModel):
    name: str | None = None
    state: str | None = None


class PlaceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    district_id: uuid.UUID | None


class PlaceCreate(BaseModel):
    name: str
    district_id: uuid.UUID | None = None


class PlaceUpdate(BaseModel):
    name: str | None = None
    district_id: uuid.UUID | None = None


class OccupationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    category: str | None


class OccupationCreate(BaseModel):
    name: str
    category: str | None = None


class OccupationUpdate(BaseModel):
    name: str | None = None
    category: str | None = None


class QualificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    level: str | None


class QualificationCreate(BaseModel):
    name: str
    level: str | None = None


class QualificationUpdate(BaseModel):
    name: str | None = None
    level: str | None = None


class FamilyTypeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str


class FamilyTypeCreate(BaseModel):
    name: str


class FamilyTypeUpdate(BaseModel):
    name: str | None = None


class HobbyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    category: str | None
    is_active: bool


class HobbyCreate(BaseModel):
    name: str
    category: str | None = None
    is_active: bool = True


class HobbyUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    is_active: bool | None = None


class InterestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    category: str | None
    is_active: bool


class InterestCreate(BaseModel):
    name: str
    category: str | None = None
    is_active: bool = True


class InterestUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    is_active: bool | None = None


class MatchWeightConfigResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    factor_code: str
    label: str
    weight_percent: int
    is_active: bool


class MatchWeightConfigCreate(BaseModel):
    factor_code: str
    label: str
    weight_percent: int
    is_active: bool = True


class MatchWeightConfigUpdate(BaseModel):
    label: str | None = None
    weight_percent: int | None = None
    is_active: bool | None = None
