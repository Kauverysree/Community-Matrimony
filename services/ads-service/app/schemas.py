import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AdvertisementCreateRequest(BaseModel):
    title: str
    content: str | None = None
    image_url: str | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None


class AdvertisementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    title: str
    content: str | None
    image_url: str | None
    start_date: datetime | None
    end_date: datetime | None
    status: str
    created_at: datetime
