import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.documents.core import CurrentUser, require_permission
from app.modules.documents.db import get_db
from app.modules.documents.models import Document
from app.modules.documents.schemas import DocumentCreateRequest, DocumentResponse

router = APIRouter(prefix="/api/v1/documents", tags=["Documents"])


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    payload: DocumentCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("documents:manage"))],
):
    doc = Document(**payload.model_dump(), uploaded_by=uuid.UUID(user.id))
    session.add(doc)
    await session.commit()
    await session.refresh(doc)
    return doc


@router.get("/{profile_id}", response_model=list[DocumentResponse])
async def list_documents(
    profile_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("documents:read"))],
):
    result = await session.execute(select(Document).where(Document.profile_id == profile_id))
    return list(result.scalars().all())


@router.get("/document/{doc_id}", response_model=DocumentResponse)
async def get_document(
    doc_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("documents:read"))],
):
    doc = await session.get(Document, doc_id)
    if not doc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return doc


@router.delete("/document/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    doc_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("documents:manage"))],
):
    await session.execute(delete(Document).where(Document.id == doc_id))
    await session.commit()
