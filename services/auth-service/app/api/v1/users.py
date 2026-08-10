import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_user_service, require_permission
from app.db.session import get_db
from app.schemas.user import SetUserActiveRequest, UserResponse
from app.services.rbac_service import RBACService
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["Users"])


def _to_response(user) -> UserResponse:
    response = UserResponse.model_validate(user)
    response.roles = RBACService.extract_role_names(user)
    return response


@router.get(
    "",
    response_model=list[UserResponse],
    dependencies=[Depends(require_permission("users:read"))],
)
async def list_users(
    user_service: Annotated[UserService, Depends(get_user_service)],
):
    users = await user_service.list_all()
    return [_to_response(user) for user in users]


@router.get(
    "/{user_id}",
    response_model=UserResponse,
    dependencies=[Depends(require_permission("users:read"))],
)
async def get_user(
    user_id: uuid.UUID,
    user_service: Annotated[UserService, Depends(get_user_service)],
):
    user = await user_service.get_by_id(user_id)
    return _to_response(user)


@router.patch(
    "/{user_id}/status",
    response_model=UserResponse,
    dependencies=[Depends(require_permission("users:manage"))],
)
async def set_user_active(
    user_id: uuid.UUID,
    payload: SetUserActiveRequest,
    user_service: Annotated[UserService, Depends(get_user_service)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    user = await user_service.set_active(user_id, payload.is_active)
    await session.commit()
    return _to_response(user)
