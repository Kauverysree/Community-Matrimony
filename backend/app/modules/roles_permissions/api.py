from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.roles_permissions.core import CurrentUser, require_permission
from app.modules.roles_permissions.db import get_db
from app.modules.roles_permissions.models import Role, RoleAssignment
from app.modules.roles_permissions.schemas import (
    RoleAssignmentCreateRequest,
    RoleAssignmentResponse,
    RoleCreateRequest,
    RoleResponse,
)

router = APIRouter(prefix="/api/v1", tags=["Roles & Permissions"])


@router.get("/roles", response_model=list[RoleResponse])
async def list_roles(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("roles:read"))],
):
    result = await session.execute(select(Role))
    return list(result.scalars().all())


@router.post("/roles", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
async def create_role(
    payload: RoleCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("roles:manage"))],
):
    role = Role(**payload.model_dump())
    session.add(role)
    await session.commit()
    await session.refresh(role)
    return role


@router.post("/role-assignments", response_model=RoleAssignmentResponse, status_code=status.HTTP_201_CREATED)
async def assign_role(
    payload: RoleAssignmentCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("roles:manage"))],
):
    assignment = RoleAssignment(**payload.model_dump())
    session.add(assignment)
    await session.commit()
    await session.refresh(assignment)
    return assignment


@router.get("/role-assignments/{user_id}", response_model=list[RoleAssignmentResponse])
async def list_user_roles(
    user_id: str,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("roles:read"))],
):
    result = await session.execute(select(RoleAssignment).where(RoleAssignment.user_id == user_id))
    return list(result.scalars().all())
