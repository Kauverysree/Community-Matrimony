import httpx
from fastapi import HTTPException, status

from app.modules.bride.core.config import settings


class UserServiceClient:
    """Thin HTTP client for the User (auth) Service — creates the profile
    owner's login account there via its public /auth/register endpoint,
    instead of duplicating a users table in this service's database (each
    service owns exactly one bounded context)."""

    async def create_profile_owner(self, *, email: str, phone: str | None, password: str) -> str:
        async with httpx.AsyncClient(base_url=settings.user_service_url, timeout=10.0) as client:
            response = await client.post(
                "/api/v1/auth/register",
                json={"email": email, "phone": phone, "password": password},
            )
        if response.status_code == status.HTTP_409_CONFLICT:
            raise HTTPException(status.HTTP_409_CONFLICT, "Email or phone already registered")
        if response.status_code >= 400:
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "User Service failed to create profile owner account")
        return response.json()["id"]
