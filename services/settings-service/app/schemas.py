import uuid

from pydantic import BaseModel, ConfigDict


class SettingUpsertRequest(BaseModel):
    key: str
    value: str
    category: str | None = None


class SettingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    key: str
    value: str
    category: str | None
