import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MatchCreateRequest(BaseModel):
    bride_id: uuid.UUID
    groom_id: uuid.UUID


class MatchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    bride_id: uuid.UUID
    groom_id: uuid.UUID
    status: str
    matched_date: datetime
    engaged_date: datetime | None
    married_date: datetime | None


class SuccessStoryCreateRequest(BaseModel):
    match_id: uuid.UUID
    title: str
    story: str | None = None
    bride_testimonial: str | None = None
    groom_testimonial: str | None = None
    photos: list[str] = []
    published: bool = False


class SuccessStoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    match_id: uuid.UUID
    title: str
    story: str | None
    bride_testimonial: str | None
    groom_testimonial: str | None
    photos: list[str]
    published: bool
    views: int
    created_at: datetime
