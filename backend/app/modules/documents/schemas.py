import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentCreateRequest(BaseModel):
    profile_id: uuid.UUID
    profile_type: str
    document_type: str
    file_url: str
    file_size: int | None = None


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    profile_id: uuid.UUID
    profile_type: str
    document_type: str
    file_url: str
    file_size: int | None
    status: str
    uploaded_by: uuid.UUID
    created_at: datetime
