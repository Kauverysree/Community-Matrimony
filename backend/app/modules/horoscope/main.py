from contextlib import asynccontextmanager
from pathlib import Path

import re

from fastapi import FastAPI, HTTPException
from fastapi.responses import RedirectResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles

from app.modules.horoscope.admin import register_admin
from app.modules.horoscope.api import router
from app.modules.horoscope.core import settings, validate_production_secrets
from app.modules.horoscope.db import Base, engine
from app.modules.horoscope.media_storage import presign_branding, s3_enabled
from app.modules.horoscope.seed import ensure_default_template


@asynccontextmanager
async def lifespan(app: FastAPI):
    validate_production_secrets()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await ensure_default_template()
    yield
    await engine.dispose()


app = FastAPI(title="Community Matrimony - Horoscope Service", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_origins_list, allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.include_router(router)
# Serves uploaded horoscope-template logos back out at the logo_url returned
# by POST /admin/horoscope/template/logo (see app/uploads.py).
Path(settings.upload_dir, "horoscope-template-logos").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")
# DB console at /admin, gated on a super_admin JWT from the User Service (see app/admin.py).
register_admin(app)


_BRANDING_NAME = re.compile(r"^[0-9]{10,16}\.(png|jpg)$")


@app.get("/media/branding/{filename}", include_in_schema=False)
async def branding_media(filename: str):
    """Stable public URL for the template logo -> 302 to a presigned S3 GET.
    The logo is shown on every member's horoscope preview, so it needs no
    auth; the bucket itself stays private."""
    if not s3_enabled() or not _BRANDING_NAME.match(filename):
        raise HTTPException(status_code=404, detail="Not found")
    return RedirectResponse(presign_branding(filename), status_code=302, headers={"Cache-Control": "public, max-age=1800"})


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok", "service": settings.service_name}
