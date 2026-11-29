import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.modules.auth.core.dependencies import (
    get_access_token,
    get_current_db_user,
    get_discovery_service,
    get_profile_service,
    require_permission,
)
from app.modules.auth.models.user import User
from app.modules.auth.schemas.interest import (
    DEFAULT_INTEREST_MESSAGE,
    INTEREST_MESSAGE_MAX_LENGTH,
    DefaultInterestMessageResponse,
    InterestResponse,
    MyInterestItem,
)
from app.modules.auth.services.discovery_service import DiscoveryService
from app.modules.auth.services.profile_service import ProfileService

router = APIRouter(prefix="/interests", tags=["Member Interests"])


@router.get(
    "/default-message",
    response_model=DefaultInterestMessageResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def default_message():
    """The text the Send Interest dialog pre-fills — and what the server
    stores when a member sends no message."""
    return DefaultInterestMessageResponse(message=DEFAULT_INTEREST_MESSAGE, max_length=INTEREST_MESSAGE_MAX_LENGTH)


@router.get("/mine", response_model=list[MyInterestItem])
async def list_my_interests(
    discovery_service: Annotated[DiscoveryService, Depends(get_discovery_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    access_token: Annotated[str, Depends(get_access_token)],
    _: Annotated[User, Depends(require_permission("profiles:browse"))],
    direction: Annotated[str | None, Query(pattern="^(sent|received)$")] = None,
):
    return await discovery_service.list_my_interests(current_user, access_token, direction=direction)


@router.post(
    "/{interest_id}/accept",
    response_model=InterestResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def accept_interest(
    interest_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    access_token: Annotated[str, Depends(get_access_token)],
):
    return await profile_service.respond_to_interest(interest_id, current_user, access_token, accept=True)


@router.post(
    "/{interest_id}/decline",
    response_model=InterestResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def decline_interest(
    interest_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    access_token: Annotated[str, Depends(get_access_token)],
):
    return await profile_service.respond_to_interest(interest_id, current_user, access_token, accept=False)


@router.post(
    "/{interest_id}/withdraw",
    response_model=InterestResponse,
    dependencies=[Depends(require_permission("profiles:browse"))],
)
async def withdraw_interest(
    interest_id: uuid.UUID,
    profile_service: Annotated[ProfileService, Depends(get_profile_service)],
    current_user: Annotated[User, Depends(get_current_db_user)],
    access_token: Annotated[str, Depends(get_access_token)],
):
    """Sender only, and only while pending (enforced by approval-service)."""
    return await profile_service.withdraw_interest(interest_id, current_user, access_token)
