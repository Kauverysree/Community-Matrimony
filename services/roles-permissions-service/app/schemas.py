import uuid

from pydantic import BaseModel, ConfigDict


class RoleCreateRequest(BaseModel):
    name: str
    permissions: list[str] = []


class RoleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    permissions: list[str]


class RoleAssignmentCreateRequest(BaseModel):
    user_id: uuid.UUID
    role_id: uuid.UUID


class RoleAssignmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    role_id: uuid.UUID
