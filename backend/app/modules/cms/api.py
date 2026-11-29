import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.cms.core import CurrentUser, require_permission
from app.modules.cms.db import get_db
from app.modules.cms.models import BlogPost, Page
from app.modules.cms.schemas import BlogPostCreateRequest, BlogPostResponse, PageCreateRequest, PageResponse

router = APIRouter(prefix="/api/v1/cms", tags=["CMS"])


@router.get("/pages", response_model=list[PageResponse])
async def list_pages(session: Annotated[AsyncSession, Depends(get_db)]):
    result = await session.execute(select(Page).where(Page.published.is_(True)))
    return list(result.scalars().all())


@router.post("/pages", response_model=PageResponse, status_code=status.HTTP_201_CREATED)
async def create_page(
    payload: PageCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("cms:manage"))],
):
    page = Page(**payload.model_dump())
    session.add(page)
    await session.commit()
    await session.refresh(page)
    return page


@router.get("/pages/{slug}", response_model=PageResponse)
async def get_page(slug: str, session: Annotated[AsyncSession, Depends(get_db)]):
    result = await session.execute(select(Page).where(Page.slug == slug))
    page = result.scalar_one_or_none()
    if not page:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Page not found")
    return page


@router.get("/blog", response_model=list[BlogPostResponse])
async def list_blog_posts(session: Annotated[AsyncSession, Depends(get_db)]):
    result = await session.execute(select(BlogPost).where(BlogPost.published.is_(True)))
    return list(result.scalars().all())


@router.post("/blog", response_model=BlogPostResponse, status_code=status.HTTP_201_CREATED)
async def create_blog_post(
    payload: BlogPostCreateRequest,
    session: Annotated[AsyncSession, Depends(get_db)],
    user: Annotated[CurrentUser, Depends(require_permission("cms:manage"))],
):
    post = BlogPost(**payload.model_dump(), author_id=uuid.UUID(user.id))
    session.add(post)
    await session.commit()
    await session.refresh(post)
    return post
