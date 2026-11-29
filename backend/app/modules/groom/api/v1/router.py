from fastapi import APIRouter

from app.modules.groom.api.v1 import profile_extras, profiles

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(profiles.router)
api_router.include_router(profile_extras.router)
