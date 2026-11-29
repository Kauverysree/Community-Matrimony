import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class PageCreateRequest(BaseModel):
    title: str
    content: str | None = None
    slug: str
    published: bool = False


class PageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    title: str
    content: str | None
    slug: str
    published: bool
    created_at: datetime


class BlogPostCreateRequest(BaseModel):
    title: str
    content: str | None = None
    published: bool = False


class BlogPostResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    title: str
    content: str | None
    author_id: uuid.UUID
    published: bool
    views: int
    created_at: datetime
