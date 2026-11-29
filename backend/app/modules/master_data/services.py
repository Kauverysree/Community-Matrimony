import uuid

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError

from app.modules.master_data.repositories import CategoryRepository


class CategoryService:
    def __init__(self, repo: CategoryRepository):
        self.repo = repo

    async def list(self) -> list:
        return await self.repo.list()

    async def create(self, **fields) -> object:
        try:
            return await self.repo.create(**fields)
        except IntegrityError as exc:
            await self.repo.session.rollback()
            raise HTTPException(status.HTTP_409_CONFLICT, "A record with this name already exists") from exc

    async def update(self, id_: uuid.UUID, **fields) -> object:
        obj = await self.repo.get(id_)
        if obj is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
        try:
            return await self.repo.update(obj, **fields)
        except IntegrityError as exc:
            await self.repo.session.rollback()
            raise HTTPException(status.HTTP_409_CONFLICT, "A record with this name already exists") from exc
