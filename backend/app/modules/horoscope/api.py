import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.horoscope.core import CurrentUser, get_current_user, require_permission, require_role
from app.modules.horoscope.db import get_db
from app.modules.horoscope.models import HoroscopeCompatibility, Nakshatra, Rasi
from app.modules.horoscope.repositories import HoroscopeTemplateRepository
from app.modules.horoscope.schemas import (
    HoroscopeCompatibilityResponse,
    HoroscopeGenerateRequest,
    HoroscopeTemplateResponse,
    HoroscopeTemplateUpdateRequest,
    LogoUploadRequest,
    LogoUploadResponse,
    NakshatraResponse,
    RasiResponse,
)
from app.modules.horoscope.services import HoroscopeTemplateService
from app.modules.horoscope.uploads import save_template_logo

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


def _get_template_service(session: AsyncSession) -> HoroscopeTemplateService:
    return HoroscopeTemplateService(HoroscopeTemplateRepository(session))


@router.get("/horoscope/template", response_model=HoroscopeTemplateResponse)
async def get_active_horoscope_template(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
):
    """Any authenticated user (bride/groom preview, or the admin editor's
    initial load) — this is styling config only, not personal data."""
    return await _get_template_service(session).get_active()


@router.put("/admin/horoscope/template", response_model=HoroscopeTemplateResponse)
async def update_horoscope_template(
    payload: HoroscopeTemplateUpdateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("horoscope:manage"))],
):
    template = await _get_template_service(session).update_active(payload.config, uuid.UUID(user.id))
    await session.commit()
    await session.refresh(template)
    return template


@router.post("/admin/horoscope/template/reset", response_model=HoroscopeTemplateResponse)
async def reset_horoscope_template(
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("horoscope:manage"))],
    _super_admin: Annotated[CurrentUser, Depends(require_role("super_admin"))],
):
    template = await _get_template_service(session).reset_to_default(uuid.UUID(user.id))
    await session.commit()
    await session.refresh(template)
    return template


@router.post("/admin/horoscope/template/logo", response_model=LogoUploadResponse)
async def upload_horoscope_template_logo(
    payload: LogoUploadRequest,
    user: Annotated[CurrentUser, Depends(require_permission("horoscope:manage"))],
):
    """Returns the uploaded logo's URL only — the caller (admin editor)
    still needs to PUT it into config.logoUrl to actually apply it, same
    two-step contract as auth-service's photo/selfie uploads."""
    try:
        return LogoUploadResponse(logo_url=save_template_logo(payload.image_base64))
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
