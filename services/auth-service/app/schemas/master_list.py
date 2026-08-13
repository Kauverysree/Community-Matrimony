import uuid

from pydantic import BaseModel, ConfigDict, Field

# Closed set of domains the generic admin CRUD endpoints are allowed to write
# to — keeps `category` from becoming a free-text field an admin (or a bug)
# could use to spray unrelated rows into this shared table.
MASTER_LIST_CATEGORIES = {"rasi", "nakshatra", "qualification", "district", "occupation", "state"}


class MasterListItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    category: str
    name: str
    parent: str | None
    is_active: bool


class MasterListItemCreate(BaseModel):
    category: str = Field(description=f"One of: {', '.join(sorted(MASTER_LIST_CATEGORIES))}")
    name: str = Field(min_length=1, max_length=150)
    parent: str | None = Field(default=None, max_length=100)


class MasterListItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    is_active: bool | None = None
