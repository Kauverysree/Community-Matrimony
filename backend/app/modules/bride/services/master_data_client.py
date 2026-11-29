import uuid

import httpx
from fastapi import HTTPException, status

from app.modules.bride.core.config import settings


class MasterDataServiceClient:
    """Thin HTTP client for master-data-service — validates hobby/interest
    selections against the admin-managed catalog there instead of trusting
    client-supplied ids and names, mirroring UserServiceClient's pattern for
    cross-service reads (see build plan Phase 0)."""

    async def _fetch(self, path: str) -> list[dict]:
        async with httpx.AsyncClient(base_url=settings.master_data_service_url, timeout=10.0) as client:
            response = await client.get(path)
        if response.status_code >= 400:
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Master Data Service request failed")
        return response.json()

    async def resolve_hobbies(self, hobby_ids: list[uuid.UUID]) -> dict[uuid.UUID, str]:
        catalog = {uuid.UUID(item["id"]): item for item in await self._fetch("/api/v1/hobbies")}
        return self._resolve(catalog, hobby_ids, "hobby")

    async def resolve_interests(self, interest_ids: list[uuid.UUID]) -> dict[uuid.UUID, str]:
        catalog = {uuid.UUID(item["id"]): item for item in await self._fetch("/api/v1/interests")}
        return self._resolve(catalog, interest_ids, "interest")

    @staticmethod
    def _resolve(catalog: dict[uuid.UUID, dict], ids: list[uuid.UUID], label: str) -> dict[uuid.UUID, str]:
        resolved: dict[uuid.UUID, str] = {}
        for id_ in ids:
            item = catalog.get(id_)
            if item is None or not item.get("is_active", True):
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Unknown or inactive {label}: {id_}")
            resolved[id_] = item["name"]
        return resolved
