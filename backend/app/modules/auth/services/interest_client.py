import uuid

import httpx

from app.modules.auth.core.config import settings
from app.modules.auth.core.exceptions import AppException


def _raise_for(response: httpx.Response) -> None:
    """Relays approval-service's 4xx (409 already pending, 403 not yours, …)
    with its own message instead of turning it into a 500."""
    if response.status_code < 400:
        return
    if response.status_code >= 500:
        response.raise_for_status()
    try:
        detail = response.json().get("detail")
    except ValueError:
        detail = None
    if not isinstance(detail, str):
        detail = "The interest request was rejected"
    raise AppException(detail, status_code=response.status_code, error_code="INTEREST_REJECTED")


class InterestServiceClient:
    """Calls approval-service's member-interest endpoints on behalf of the
    already-authenticated caller — forwards their own access token (rather
    than minting an internal service token) since the caller's own
    "profiles:browse" permission and identity (their real user id) are
    exactly what approval-service needs to authorize send/accept/decline."""

    def __init__(self, access_token: str):
        self._headers = {"Authorization": f"Bearer {access_token}"}

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(base_url=settings.approval_service_url, timeout=5.0, headers=self._headers)

    async def status_between(self, profile_a: uuid.UUID, profile_b: uuid.UUID) -> str:
        async with self._client() as client:
            response = await client.get("/api/v1/interests/status", params={"a": str(profile_a), "b": str(profile_b)})
        _raise_for(response)
        return response.json()["status"]

    async def send(
        self, *, sender_profile_id: uuid.UUID, sender_user_id: uuid.UUID,
        receiver_profile_id: uuid.UUID, receiver_user_id: uuid.UUID, message: str | None,
    ) -> dict:
        async with self._client() as client:
            response = await client.post(
                "/api/v1/interests",
                json={
                    "sender_profile_id": str(sender_profile_id),
                    "sender_user_id": str(sender_user_id),
                    "receiver_profile_id": str(receiver_profile_id),
                    "receiver_user_id": str(receiver_user_id),
                    "message": message,
                },
            )
        _raise_for(response)
        return response.json()

    async def list_for_profile(self, profile_id: uuid.UUID, *, direction: str | None = None) -> list[dict]:
        params: dict[str, str] = {"profile_id": str(profile_id)}
        if direction:
            params["direction"] = direction
        async with self._client() as client:
            response = await client.get("/api/v1/interests", params=params)
        _raise_for(response)
        return response.json()

    async def respond(self, interest_id: uuid.UUID, *, accept: bool) -> dict:
        return await self._post_action(interest_id, "accept" if accept else "decline")

    async def withdraw(self, interest_id: uuid.UUID) -> dict:
        return await self._post_action(interest_id, "withdraw")

    async def _post_action(self, interest_id: uuid.UUID, action: str) -> dict:
        async with self._client() as client:
            response = await client.post(f"/api/v1/interests/{interest_id}/{action}")
        _raise_for(response)
        return response.json()
