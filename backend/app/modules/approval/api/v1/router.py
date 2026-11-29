from fastapi import APIRouter

from app.modules.approval.api.v1 import approvals, interests

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(approvals.router)
api_router.include_router(interests.router)
