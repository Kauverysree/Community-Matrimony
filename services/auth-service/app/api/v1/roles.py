import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_rbac_service, require_permission
from app.db.session import get_db
from app.schemas.role import (
    AssignPermissionRequest,
    AssignRoleRequest,
    PermissionCreateRequest,
    PermissionResponse,
    RoleCreateRequest,
    RoleResponse,
)
from app.services.rbac_service import RBACService

router = APIRouter(prefix="/rbac", tags=["Roles & Permissions"])


@router.get(
    "/roles",
    response_model=list[RoleResponse],
    dependencies=[Depends(require_permission("rbac:manage"))],
)
async def list_roles(
    rbac_service: Annotated[RBACService, Depends(get_rbac_service)],
):
    roles = await rbac_service.list_roles()
    return [
        RoleResponse(
            id=role.id,
            name=role.name,
            description=role.description,
            permissions=[rp.permission.code for rp in role.role_permissions],
        )
        for role in roles
    ]


@router.post(
    "/roles",
    response_model=RoleResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("rbac:manage"))],
)
async def create_role(
    payload: RoleCreateRequest,
    rbac_service: Annotated[RBACService, Depends(get_rbac_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    role = await rbac_service.create_role(payload.name, payload.description)
    await session.commit()
    return RoleResponse(id=role.id, name=role.name, description=role.description, permissions=[])


@router.post(
    "/permissions",
    response_model=PermissionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("rbac:manage"))],
)
async def create_permission(
    payload: PermissionCreateRequest,
    rbac_service: Annotated[RBACService, Depends(get_rbac_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    permission = await rbac_service.create_permission(payload.code, payload.description)
    await session.commit()
    return permission


@router.post(
    "/roles/{role_name}/permissions",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_permission("rbac:manage"))],
)
async def assign_permission_to_role(
    role_name: str,
    payload: AssignPermissionRequest,
    rbac_service: Annotated[RBACService, Depends(get_rbac_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    await rbac_service.assign_permission_to_role(role_name, payload.permission_code)
    await session.commit()


@router.post(
    "/users/{user_id}/roles",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_permission("rbac:manage"))],
)
async def assign_role_to_user(
    user_id: uuid.UUID,
    payload: AssignRoleRequest,
    rbac_service: Annotated[RBACService, Depends(get_rbac_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    await rbac_service.assign_role_to_user(user_id, payload.role_name)
    await session.commit()
