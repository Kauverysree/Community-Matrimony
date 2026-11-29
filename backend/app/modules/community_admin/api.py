import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.community_admin.core import CurrentUser, require_permission
from app.modules.community_admin.db import get_db
from app.modules.community_admin.models import CommunityAssignment
from app.modules.community_admin.schemas import CommunityAssignmentCreateRequest, CommunityAssignmentResponse

router = APIRouter(prefix="/api/v1/community-admins", tags=["Community Admin"])


@router.get("", response_model=list[CommunityAssignmentResponse])
async def list_assignments(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("admins:read"))],
):
    result = await session.execute(select(CommunityAssignment))
    return list(result.scalars().all())


@router.post("", response_model=CommunityAssignmentResponse, status_code=status.HTTP_201_CREATED)
async def assign_admin(
    payload: CommunityAssignmentCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("admins:manage"))],
):
    assignment = CommunityAssignment(**payload.model_dump())
    session.add(assignment)
    await session.commit()
    await session.refresh(assignment)
    return assignment


@router.get("/{admin_id}", response_model=CommunityAssignmentResponse)
async def get_assignment(
    admin_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("admins:read"))],
):
    result = await session.execute(select(CommunityAssignment).where(CommunityAssignment.admin_id == admin_id))
    assignment = result.scalar_one_or_none()
    if not assignment:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Assignment not found")
    return assignment
