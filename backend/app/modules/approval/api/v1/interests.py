import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.approval.core.security import CurrentUser, require_permission
from app.modules.approval.db.session import get_db
from app.modules.approval.repositories.member_interest_repository import MemberInterestRepository
from app.modules.approval.schemas.member_interest import InterestCreateRequest, InterestResponse, InterestStatusResponse
from app.modules.approval.services.member_interest_service import MemberInterestService

router = APIRouter(prefix="/interests", tags=["Member Interests"])


def get_interest_service(session: Annotated[AsyncSession, Depends(get_db)]) -> MemberInterestService:
    return MemberInterestService(MemberInterestRepository(session))


@router.post("", response_model=InterestResponse, status_code=status.HTTP_201_CREATED)
async def send_interest(
    payload: InterestCreateRequest,
    service: Annotated[MemberInterestService, Depends(get_interest_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:browse"))],
):
    entry = await service.send(payload, uuid.UUID(user.id))
    await session.commit()
    return entry


@router.get("/status", response_model=InterestStatusResponse)
async def get_status(
    service: Annotated[MemberInterestService, Depends(get_interest_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:browse"))],
    a: uuid.UUID = Query(...),
    b: uuid.UUID = Query(...),
):
    status_value, interest_id = await service.status_between(a, b, uuid.UUID(user.id))
    return InterestStatusResponse(status=status_value, interest_id=interest_id)


@router.get("", response_model=list[InterestResponse])
async def list_interests(
    service: Annotated[MemberInterestService, Depends(get_interest_service)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:browse"))],
    profile_id: uuid.UUID = Query(...),
    direction: Annotated[str | None, Query(pattern="^(sent|received)$")] = None,
):
    return await service.list_for_profile(profile_id, uuid.UUID(user.id), direction=direction)


@router.post("/{interest_id}/accept", response_model=InterestResponse)
async def accept_interest(
    interest_id: uuid.UUID,
    service: Annotated[MemberInterestService, Depends(get_interest_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:browse"))],
):
    entry = await service.accept(interest_id, uuid.UUID(user.id))
    await session.commit()
    return entry


@router.post("/{interest_id}/decline", response_model=InterestResponse)
async def decline_interest(
    interest_id: uuid.UUID,
    service: Annotated[MemberInterestService, Depends(get_interest_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:browse"))],
):
    entry = await service.decline(interest_id, uuid.UUID(user.id))
    await session.commit()
    return entry


@router.post("/{interest_id}/withdraw", response_model=InterestResponse)
async def withdraw_interest(
    interest_id: uuid.UUID,
    service: Annotated[MemberInterestService, Depends(get_interest_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:browse"))],
):
    entry = await service.withdraw(interest_id, uuid.UUID(user.id))
    await session.commit()
    return entry
