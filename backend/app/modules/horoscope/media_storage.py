"""Branding media (horoscope template logo) in the same private S3 bucket
auth-service uses for member photos.

* S3 configured (AWS_S3_BUCKET + keys): the logo is stored under
  ``media/branding/horoscope-template-logos/`` and exposed through a stable
  URL on this service — ``GET /media/branding/<file>`` — that 302-redirects
  to a short-lived presigned S3 GET. The stable URL is what gets saved into
  the template config, so it never expires; the bucket itself stays private.
* Not configured: falls back to the previous local-disk behaviour
  (UPLOAD_DIR, served by the /uploads static mount).
"""

from __future__ import annotations

import io
from functools import lru_cache

from app.modules.horoscope.core import settings

BRANDING_PREFIX = "media/branding/horoscope-template-logos/"


def s3_enabled() -> bool:
    backend = settings.storage_backend.strip().lower()
    if backend == "local":
        return False
    configured = bool(settings.aws_s3_bucket and settings.aws_access_key_id and settings.aws_secret_access_key)
    return backend == "s3" or configured


@lru_cache
def _client():
    import boto3
    from botocore.config import Config

    kwargs: dict = {
        "region_name": settings.aws_region,
        "config": Config(signature_version="s3v4", s3={"addressing_style": "virtual"}),
    }
    if settings.aws_access_key_id and settings.aws_secret_access_key:
        kwargs["aws_access_key_id"] = settings.aws_access_key_id
        kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
    if settings.aws_s3_endpoint_url:
        kwargs["endpoint_url"] = settings.aws_s3_endpoint_url
    return boto3.client("s3", **kwargs)


def normalise_logo(raw: bytes) -> tuple[bytes, str, str]:
    """Decode with Pillow (rejects non-images), drop metadata, cap at 1024px.
    Returns (bytes, extension, content_type). PNG keeps transparency."""
    from PIL import Image, ImageOps

    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except Exception as exc:  # noqa: BLE001
        raise ValueError("The logo is not a valid image") from exc
    img = ImageOps.exif_transpose(img)
    if max(img.size) > 1024:
        img.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    has_alpha = img.mode in ("RGBA", "LA", "P")
    buf = io.BytesIO()
    if has_alpha:
        img.convert("RGBA").save(buf, format="PNG", optimize=True)
        return buf.getvalue(), "png", "image/png"
    img.convert("RGB").save(buf, format="JPEG", quality=90, optimize=True)
    return buf.getvalue(), "jpg", "image/jpeg"


def put_branding(filename: str, data: bytes, content_type: str) -> str:
    _client().put_object(
        Bucket=settings.aws_s3_bucket,
        Key=BRANDING_PREFIX + filename,
        Body=data,
        ContentType=content_type,
        CacheControl="public, max-age=31536000, immutable",
        ServerSideEncryption="AES256",
    )
    return f"{settings.public_base_url}/media/branding/{filename}"


def presign_branding(filename: str) -> str:
    return _client().generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.aws_s3_bucket, "Key": BRANDING_PREFIX + filename},
        ExpiresIn=settings.s3_presign_get_ttl,
    )
