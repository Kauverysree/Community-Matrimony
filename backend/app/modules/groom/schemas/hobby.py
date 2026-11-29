import uuid

from pydantic import BaseModel, ConfigDict


class ProfileHobbyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    hobby_id: uuid.UUID
    hobby_name: str


class HobbiesUpdateRequest(BaseModel):
    hobby_ids: list[uuid.UUID]


class ProfileInterestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    interest_id: uuid.UUID
    interest_name: str


class InterestsUpdateRequest(BaseModel):
    interest_ids: list[uuid.UUID]
