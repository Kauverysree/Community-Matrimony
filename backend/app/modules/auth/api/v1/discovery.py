"""Member dashboard discovery endpoints (Module 03). All member-only
(profiles:browse) and all resolved from the caller's own profile_type +
partner preferences on the server — see DiscoveryService.

Registered before app.api.v1.profiles in router.py for the same
literal-segment reason as profile_media."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query

from app.modules.auth.core.dependencies import get_access_token, get_current_db_user, get_discovery_service, require_permission
from app.modules.auth.models.user import User
from app.modules.auth.repositories.discovery_repository import SearchFilters
from app.modules.auth.schemas.discovery import (
    DashboardStatsResponse,
    MatchItem,
    RecommendationsResponse,
    SearchOptionsResponse,
    SearchResponse,
)
from app.modules.auth.services.discovery_service import DiscoveryService

router = APIRouter(prefix="/profiles", tags=["Discovery"], dependencies=[Depends(require_permission("profiles:browse"))])

Service = Annotated[DiscoveryService, Depends(get_discovery_service)]
DbUser = Annotated[User, Depends(get_current_db_user)]
Token = Annotated[str, Depends(get_access_token)]


@router.get("/search", response_model=SearchResponse)
async def search_profiles(
    service: Service,
    current_user: DbUser,
    access_token: Token,
    age_min: int | None = Query(default=None, ge=18, le=100),
    age_max: int | None = Query(default=None, ge=18, le=100),
    height_min: int | None = Query(default=None, ge=100, le=250, description="cm"),
    height_max: int | None = Query(default=None, ge=100, le=250, description="cm"),
    religion: str | None = Query(default=None, max_length=100),
    caste: str | None = Query(default=None, max_length=100, description="Caste or community"),
    community: str | None = Query(default=None, max_length=100, description="Alias of caste"),
    mother_tongue: str | None = Query(default=None, max_length=100),
    marital_status: str | None = Query(default=None, max_length=100),
    education: str | None = Query(default=None, max_length=200),
    occupation: str | None = Query(default=None, max_length=200),
    state: str | None = Query(default=None, max_length=100),
    district: str | None = Query(default=None, max_length=100, description="District or city"),
    city: str | None = Query(default=None, max_length=100, description="Alias of district"),
    rasi: str | None = Query(default=None, max_length=100),
    nakshatra: str | None = Query(default=None, max_length=100),
    profile_code: str | None = Query(default=None, max_length=40),
    keyword: str | None = Query(default=None, max_length=100, description="Name or occupation"),
    sort: Literal["relevance", "newest", "recently_active"] = Query(default="relevance"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=48),
):
    """Member search. The profile type searched is never a parameter: it is
    always the opposite of the caller's own profile (plus approved, not
    self), so an extra ?profile_type= is simply ignored."""
    filters = SearchFilters(
        age_min=age_min, age_max=age_max, height_min=height_min, height_max=height_max,
        religion=religion, caste=caste or community, mother_tongue=mother_tongue, marital_status=marital_status,
        education=education, occupation=occupation, state=state, district=district or city,
        rasi=rasi, nakshatra=nakshatra, profile_code=profile_code, keyword=keyword,
    )
    return await service.search(current_user, access_token, filters, sort=sort, page=page, page_size=page_size)


@router.get("/search/options", response_model=SearchOptionsResponse)
async def search_options(service: Service, current_user: DbUser):
    return await service.search_options(current_user)


@router.get("/discovery/recommendations", response_model=RecommendationsResponse)
async def recommendations(service: Service, current_user: DbUser, limit: int = Query(default=12, ge=1, le=48)):
    return await service.recommendations(current_user, limit=limit)


@router.get("/discovery/new", response_model=list[MatchItem])
async def new_matches(
    service: Service,
    current_user: DbUser,
    window: Literal["today", "yesterday", "week"] = Query(default="week"),
    limit: int = Query(default=12, ge=1, le=48),
):
    return await service.new_matches(current_user, window=window, limit=limit)


@router.get("/discovery/recently-joined", response_model=list[MatchItem])
async def recently_joined(service: Service, current_user: DbUser, limit: int = Query(default=8, ge=1, le=48)):
    return await service.recently_joined(current_user, limit=limit)


@router.get("/discovery/mutual", response_model=list[MatchItem])
async def mutual_matches(service: Service, current_user: DbUser, access_token: Token, limit: int = Query(default=12, ge=1, le=48)):
    return await service.mutual_matches(current_user, access_token, limit=limit)


@router.get("/me/visitors", response_model=list[MatchItem])
async def my_visitors(service: Service, current_user: DbUser, limit: int = Query(default=12, ge=1, le=48)):
    return await service.visitors(current_user, limit=limit)


@router.get("/me/viewed", response_model=list[MatchItem])
async def profiles_i_viewed(service: Service, current_user: DbUser, limit: int = Query(default=12, ge=1, le=48)):
    return await service.viewed_by_me(current_user, limit=limit)


@router.get("/me/dashboard-stats", response_model=DashboardStatsResponse)
async def dashboard_stats(service: Service, current_user: DbUser, access_token: Token):
    return await service.dashboard_stats(current_user, access_token)
