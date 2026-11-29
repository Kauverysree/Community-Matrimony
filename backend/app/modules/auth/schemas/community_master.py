import uuid

from pydantic import BaseModel, ConfigDict, Field


class CommunityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    religion: str
    name: str


class SubCommunityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    community_id: uuid.UUID
    name: str


class CommunityCreate(BaseModel):
    religion: str = Field(min_length=1, max_length=100)
    name: str = Field(min_length=1, max_length=100)


class SubCommunityCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
