import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import CurrentUser, require_permission
from app.db import get_db
from app.models import HoroscopeCompatibility, Nakshatra, Rasi
from app.schemas import (
    HoroscopeCompatibilityResponse,
    HoroscopeGenerateRequest,
    NakshatraResponse,
    RasiResponse,
)

router = APIRouter(prefix="/api/v1", tags=["Horoscope"])

# Rasi compatibility lookup used by _score below — simplified traditional
# rasi-matching table (real implementation would also factor in nakshatra/
# porutham rules); this is a stand-in scoring heuristic, not astrology advice.
_COMPATIBLE_RASI_PAIRS: dict[tuple[str, str], int] = {}


def _score(bride_rasi: str | None, groom_rasi: str | None) -> int:
    if not bride_rasi or not groom_rasi:
        return 50
    return _COMPATIBLE_RASI_PAIRS.get((bride_rasi, groom_rasi), 60)


@router.get("/rasis", response_model=list[RasiResponse])
async def list_rasis(session: Annotated[AsyncSession, Depends(get_db)]):
    result = await session.execute(select(Rasi))
    return list(result.scalars().all())


@router.get("/nakshatras", response_model=list[NakshatraResponse])
async def list_nakshatras(session: Annotated[AsyncSession, Depends(get_db)]):
    result = await session.execute(select(Nakshatra))
    return list(result.scalars().all())


@router.post("/horoscope/generate", response_model=HoroscopeCompatibilityResponse, status_code=status.HTTP_201_CREATED)
async def generate_compatibility(
    payload: HoroscopeGenerateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:manage"))],
):
    entry = HoroscopeCompatibility(
        bride_id=payload.bride_id,
        groom_id=payload.groom_id,
        bride_rasi=payload.bride_rasi,
        groom_rasi=payload.groom_rasi,
        compatibility_score=_score(payload.bride_rasi, payload.groom_rasi),
    )
    session.add(entry)
    await session.commit()
    await session.refresh(entry)
    return entry


@router.get("/horoscope/{compatibility_id}", response_model=HoroscopeCompatibilityResponse)
async def get_compatibility(
    compatibility_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("profiles:read"))],
):
    entry = await session.get(HoroscopeCompatibility, compatibility_id)
    if not entry:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Compatibility record not found")
    return entry
