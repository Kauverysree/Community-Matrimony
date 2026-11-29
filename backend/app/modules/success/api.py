import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.success.core import CurrentUser, require_permission
from app.modules.success.db import get_db
from app.modules.success.models import Match, SuccessStory
from app.modules.success.schemas import MatchCreateRequest, MatchResponse, SuccessStoryCreateRequest, SuccessStoryResponse

router = APIRouter(prefix="/api/v1", tags=["Success Stories"])


@router.post("/matches", response_model=MatchResponse, status_code=status.HTTP_201_CREATED)
async def create_match(
    payload: MatchCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    match = Match(bride_id=payload.bride_id, groom_id=payload.groom_id)
    session.add(match)
    await session.commit()
    await session.refresh(match)
    return match


@router.get("/matches/{match_id}", response_model=MatchResponse)
async def get_match(
    match_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    match = await session.get(Match, match_id)
    if not match:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    return match


@router.get("/success-stories", response_model=list[SuccessStoryResponse])
async def list_stories(session: Annotated[AsyncSession, Depends(get_db)]):
    result = await session.execute(select(SuccessStory).where(SuccessStory.published.is_(True)))
    return list(result.scalars().all())


@router.post("/success-stories", response_model=SuccessStoryResponse, status_code=status.HTTP_201_CREATED)
async def create_story(
    payload: SuccessStoryCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("cms:manage"))],
):
    story = SuccessStory(**payload.model_dump())
    session.add(story)
    await session.commit()
    await session.refresh(story)
    return story
