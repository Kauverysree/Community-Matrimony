import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.core.cache import USERS_LIST_CACHE_KEY, get_cached, invalidate, set_cached
from app.modules.auth.core.dependencies import get_user_service, require_permission
from app.modules.auth.core.redis import get_redis
from app.modules.auth.db.session import get_db
from app.modules.auth.schemas.user import SetUserActiveRequest, UserResponse
from app.modules.auth.services.rbac_service import RBACService
from app.modules.auth.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["Users"])


@router.get(
    "",
    response_model=list[UserResponse],
    dependencies=[Depends(require_permission("users:read"))],
)
async def list_users(
    user_service: Annotated[UserService, Depends(get_user_service)],
    redis_client: Annotated[Redis, Depends(get_redis)],
):
    # Read-through cache: see app/core/cache.py for TTL rationale and
    # invalidation points. Response shape/type is identical on hit or miss.
    cached = await get_cached(redis_client, USERS_LIST_CACHE_KEY)
    if cached is not None:
        return [UserResponse.model_validate(item) for item in cached]

    users = await user_service.list_all()
    response = [RBACService.to_user_response(user) for user in users]
    await set_cached(redis_client, USERS_LIST_CACHE_KEY, [u.model_dump(mode="json") for u in response])
    return response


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
    return RBACService.to_user_response(user)


@router.patch(
    "/{user_id}/status",
    response_model=UserResponse,
    dependencies=[Depends(require_permission("users:manage"))],
)
async def set_user_active(
    user_id: uuid.UUID,
    payload: SetUserActiveRequest,
    user_service: Annotated[UserService, Depends(get_user_service)],
    redis_client: Annotated[Redis, Depends(get_redis)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    user = await user_service.set_active(user_id, payload.is_active)
    await session.commit()
    await invalidate(redis_client, USERS_LIST_CACHE_KEY)
    return RBACService.to_user_response(user)


@router.delete(
    "/{user_id}",
    status_code=204,
    dependencies=[Depends(require_permission("users:manage"))],
)
async def delete_user(
    user_id: uuid.UUID,
    user_service: Annotated[UserService, Depends(get_user_service)],
    redis_client: Annotated[Redis, Depends(get_redis)],
    session: Annotated[AsyncSession, Depends(get_db)],
):
    await user_service.delete(user_id)
    await session.commit()
    await invalidate(redis_client, USERS_LIST_CACHE_KEY)
