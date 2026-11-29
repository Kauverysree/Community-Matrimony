from fastapi import APIRouter

from app.modules.auth.api.v1 import audit_logs, auth, community_master, discovery, interests, media, profile_media, profiles, roles, users

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(roles.router)
# profile_media first: it has literal-segment paths under /profiles
# (/profiles/photos/...) that must win over profiles' GET /profiles/{profile_id}.
api_router.include_router(profile_media.router)
api_router.include_router(discovery.router)
api_router.include_router(profiles.router)
api_router.include_router(interests.router)
api_router.include_router(audit_logs.router)
api_router.include_router(community_master.router)
# Direct-to-S3 uploads + signed media gateway (app/media/).
api_router.include_router(media.router)
