from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Community, District, FamilyType, Occupation, Place, Qualification, Religion
from app.schemas import (
    CommunityResponse,
    DistrictResponse,
    OccupationResponse,
    PlaceResponse,
    QualificationResponse,
    ReligionResponse,
)

router = APIRouter(prefix="/api/v1", tags=["Master Data"])

# Read-only lookup endpoints — no auth required, mirrors typical public
# reference-data APIs (populated separately via an admin/seed script).


@router.get("/religions", response_model=list[ReligionResponse])
async def list_religions(session: Annotated[AsyncSession, Depends(get_db)]):
    return list((await session.execute(select(Religion))).scalars().all())


@router.get("/communities", response_model=list[CommunityResponse])
async def list_communities(session: Annotated[AsyncSession, Depends(get_db)]):
    return list((await session.execute(select(Community))).scalars().all())


@router.get("/districts", response_model=list[DistrictResponse])
async def list_districts(session: Annotated[AsyncSession, Depends(get_db)]):
    return list((await session.execute(select(District))).scalars().all())


@router.get("/places", response_model=list[PlaceResponse])
async def list_places(session: Annotated[AsyncSession, Depends(get_db)]):
    return list((await session.execute(select(Place))).scalars().all())


@router.get("/occupations", response_model=list[OccupationResponse])
async def list_occupations(session: Annotated[AsyncSession, Depends(get_db)]):
    return list((await session.execute(select(Occupation))).scalars().all())


@router.get("/qualifications", response_model=list[QualificationResponse])
async def list_qualifications(session: Annotated[AsyncSession, Depends(get_db)]):
    return list((await session.execute(select(Qualification))).scalars().all())
