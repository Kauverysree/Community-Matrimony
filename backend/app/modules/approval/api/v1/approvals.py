import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.approval.core.security import CurrentUser, require_permission
from app.modules.approval.db.session import get_db
from app.modules.approval.repositories.approval_repository import ApprovalRepository
from app.modules.approval.schemas.approval import (
    ApprovalCreateRequest,
    ApprovalDecisionRequest,
    ApprovalHistoryResponse,
    ApprovalResponse,
)
from app.modules.approval.services.approval_service import ApprovalService

router = APIRouter(prefix="/approvals", tags=["Profile Approval"])


def get_approval_service(session: Annotated[AsyncSession, Depends(get_db)]) -> ApprovalService:
    return ApprovalService(ApprovalRepository(session))


@router.post("", response_model=ApprovalResponse, status_code=status.HTTP_201_CREATED)
async def submit_for_approval(
    payload: ApprovalCreateRequest,
    service: Annotated[ApprovalService, Depends(get_approval_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    entry = await service.submit(payload)
    await session.commit()
    return entry


@router.get("/pending", response_model=list[ApprovalResponse])
async def list_pending(
    service: Annotated[ApprovalService, Depends(get_approval_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
    profile_type: str | None = None,
):
    community = user.community if user.is_scoped else None
    district = user.district if user.is_scoped else None
    return await service.list_pending(profile_type, community=community, district=district)


@router.post("/{approval_id}/approve", response_model=ApprovalResponse)
async def approve(
    approval_id: uuid.UUID,
    payload: ApprovalDecisionRequest,
    service: Annotated[ApprovalService, Depends(get_approval_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    entry = await service.approve(approval_id, uuid.UUID(user.id), payload)
    await session.commit()
    return entry


@router.post("/{approval_id}/reject", response_model=ApprovalResponse)
async def reject(
    approval_id: uuid.UUID,
    payload: ApprovalDecisionRequest,
    service: Annotated[ApprovalService, Depends(get_approval_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    entry = await service.reject(approval_id, uuid.UUID(user.id), payload)
    await session.commit()
    return entry


@router.get("/history/{approval_id}", response_model=list[ApprovalHistoryResponse])
async def get_history(
    approval_id: uuid.UUID,
    service: Annotated[ApprovalService, Depends(get_approval_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    return await service.get_history(approval_id)
