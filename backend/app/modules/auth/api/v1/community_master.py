import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.core.dependencies import (
    CurrentUser,
    get_community_repository,
    get_current_user,
    get_db,
    get_master_list_repository,
    require_permission,
)
from app.modules.auth.core.exceptions import NotFoundException, ValidationException
from app.modules.auth.models.community_master import Community, SubCommunity
from app.modules.auth.models.master_list import MasterListItem
from app.modules.auth.repositories.community_repository import CommunityRepository
from app.modules.auth.repositories.master_list_repository import MasterListRepository
from app.modules.auth.schemas.community_master import (
    CommunityCreate,
    CommunityResponse,
    SubCommunityCreate,
    SubCommunityResponse,
)
from app.modules.auth.schemas.master_list import (
    MASTER_LIST_CATEGORIES,
    MasterListItemCreate,
    MasterListItemResponse,
    MasterListItemUpdate,
)

router = APIRouter(prefix="/master", tags=["Master Data"])


@router.get("/communities", response_model=list[CommunityResponse])
async def list_communities(
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    community_repository: Annotated[CommunityRepository, Depends(get_community_repository)],
):
    return await community_repository.get_all()


@router.post(
    "/communities",
    response_model=CommunityResponse,
    status_code=201,
    dependencies=[Depends(require_permission("master:manage"))],
)
async def create_community(
    payload: CommunityCreate,
    community_repository: Annotated[CommunityRepository, Depends(get_community_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    community = await community_repository.create(Community(religion=payload.religion, name=payload.name))
    await session.commit()
    return community


@router.delete(
    "/communities/{community_id}",
    status_code=204,
    dependencies=[Depends(require_permission("master:manage"))],
)
async def delete_community(
    community_id: uuid.UUID,
    community_repository: Annotated[CommunityRepository, Depends(get_community_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    community = await community_repository.get_by_id(community_id)
    if not community:
        raise NotFoundException("Community not found")
    await community_repository.delete(community)
    await session.commit()


@router.get("/communities/{community_id}/sub-communities", response_model=list[SubCommunityResponse])
async def list_sub_communities(
    community_id: uuid.UUID,
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    community_repository: Annotated[CommunityRepository, Depends(get_community_repository)],
):
    if not await community_repository.get_by_id(community_id):
        raise NotFoundException("Community not found")
    return await community_repository.get_sub_communities(community_id)


@router.post(
    "/communities/{community_id}/sub-communities",
    response_model=SubCommunityResponse,
    status_code=201,
    dependencies=[Depends(require_permission("master:manage"))],
)
async def create_sub_community(
    community_id: uuid.UUID,
    payload: SubCommunityCreate,
    community_repository: Annotated[CommunityRepository, Depends(get_community_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    if not await community_repository.get_by_id(community_id):
        raise NotFoundException("Community not found")
    sub_community = await community_repository.create_sub_community(
        SubCommunity(community_id=community_id, name=payload.name)
    )
    await session.commit()
    return sub_community


@router.delete(
    "/sub-communities/{sub_community_id}",
    status_code=204,
    dependencies=[Depends(require_permission("master:manage"))],
)
async def delete_sub_community(
    sub_community_id: uuid.UUID,
    community_repository: Annotated[CommunityRepository, Depends(get_community_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    sub_community = await community_repository.get_sub_community_by_id(sub_community_id)
    if not sub_community:
        raise NotFoundException("Sub-community not found")
    await community_repository.delete_sub_community(sub_community)
    await session.commit()


@router.get("/rasis", response_model=list[MasterListItemResponse])
async def list_rasis(
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
):
    return await master_list_repository.get_by_category("rasi")


@router.get("/nakshatras", response_model=list[MasterListItemResponse])
async def list_nakshatras(
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
):
    return await master_list_repository.get_by_category("nakshatra")


@router.get("/qualifications", response_model=list[MasterListItemResponse])
async def list_qualifications(
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
):
    return await master_list_repository.get_by_category("qualification")


@router.get("/occupations", response_model=list[MasterListItemResponse])
async def list_occupations(
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
):
    return await master_list_repository.get_by_category("occupation")


@router.get("/states", response_model=list[MasterListItemResponse])
async def list_states(
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
):
    return await master_list_repository.get_by_category("state")


@router.get("/districts", response_model=list[MasterListItemResponse])
async def list_districts(
    _current_user: Annotated[CurrentUser, Depends(get_current_user)],
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
    state: Annotated[str | None, Query(description="Filter to districts of this state")] = None,
):
    return await master_list_repository.get_by_category("district", parent=state)


@router.get(
    "/list-items",
    response_model=list[MasterListItemResponse],
    dependencies=[Depends(require_permission("master:manage"))],
)
async def list_master_items(
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
    category: Annotated[str, Query(description=f"One of: {', '.join(sorted(MASTER_LIST_CATEGORIES))}")],
):
    """Admin-only listing that, unlike the public per-domain GETs above,
    includes disabled rows too — the master-data management screens need to
    show and toggle them, not just the values a profile form should offer."""
    if category not in MASTER_LIST_CATEGORIES:
        raise ValidationException(f"Unknown category '{category}'")
    return await master_list_repository.get_by_category(category, include_inactive=True)


@router.post(
    "/list-items",
    response_model=MasterListItemResponse,
    status_code=201,
    dependencies=[Depends(require_permission("master:manage"))],
)
async def create_master_item(
    payload: MasterListItemCreate,
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    if payload.category not in MASTER_LIST_CATEGORIES:
        raise ValidationException(f"Unknown category '{payload.category}'")
    item = await master_list_repository.create(
        MasterListItem(category=payload.category, name=payload.name, parent=payload.parent)
    )
    await session.commit()
    return item


@router.patch(
    "/list-items/{item_id}",
    response_model=MasterListItemResponse,
    dependencies=[Depends(require_permission("master:manage"))],
)
async def update_master_item(
    item_id: uuid.UUID,
    payload: MasterListItemUpdate,
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    item = await master_list_repository.get_by_id(item_id)
    if not item:
        raise NotFoundException("Master list item not found")
    if payload.name is not None:
        item.name = payload.name
    if payload.is_active is not None:
        item.is_active = payload.is_active
    await master_list_repository.update(item)
    await session.commit()
    return item


@router.delete(
    "/list-items/{item_id}",
    status_code=204,
    dependencies=[Depends(require_permission("master:manage"))],
)
async def delete_master_item(
    item_id: uuid.UUID,
    master_list_repository: Annotated[MasterListRepository, Depends(get_master_list_repository)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    item = await master_list_repository.get_by_id(item_id)
    if not item:
        raise NotFoundException("Master list item not found")
    await master_list_repository.delete(item)
    await session.commit()
