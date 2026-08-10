import uuid

from pydantic import BaseModel, ConfigDict, Field


class RoleCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=50)
    description: str | None = None


class PermissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    description: str | None


class RoleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: str | None
    permissions: list[str] = Field(default_factory=list)


class AssignRoleRequest(BaseModel):
    role_name: str


class PermissionCreateRequest(BaseModel):
    code: str = Field(min_length=2, max_length=100)
    description: str | None = None


class AssignPermissionRequest(BaseModel):
    permission_code: str
