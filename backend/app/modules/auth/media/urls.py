"""Media references and signed gateway URLs.

The database never stores a public URL for new media. It stores a *ref*:

    media://image/<prefix>                -> <prefix>/{sm,md,lg}.webp
    media://file/<prefix>/original.pdf    -> exactly that object

Every API response turns a ref into a **gateway URL** on this service:

    {PUBLIC_BASE_URL}/api/v1/media/v/<token>/<variant>

``token`` is an HMAC-signed, expiring capability for one ref (the variant is
deliberately *not* signed, so the frontend can swap ``/md`` for ``/lg`` to
open the HD version, or ``/sm`` for thumbnails). Hitting the URL returns a
302 to a short-lived presigned S3 GET — so the bytes always come straight
from the private bucket, and nobody without a fresh API response can read a
photo. Expiry is rounded to the hour so the same image keeps the same URL
for a while, which lets the browser cache it.
"""

from __future__ import annotations

import base64
import json
import time
from urllib.parse import urlsplit, urlunsplit

from app.modules.auth.core.config import settings
from app.modules.auth.media.storage import sign_value, verify_signature

MEDIA_SCHEME = "media://"
IMAGE_VARIANTS = ("sm", "md", "lg")
FILE_VARIANT = "file"


def image_ref(prefix: str) -> str:
    return f"{MEDIA_SCHEME}image/{prefix.strip('/')}"


def file_ref(key: str) -> str:
    return f"{MEDIA_SCHEME}file/{key.strip('/')}"


def is_media_ref(value: str | None) -> bool:
    return bool(value) and value.startswith(MEDIA_SCHEME)  # type: ignore[union-attr]


def parse_ref(ref: str) -> tuple[str, str]:
    """-> (kind, path) where kind is 'image' or 'file'."""
    if not is_media_ref(ref):
        raise ValueError("Not a media ref")
    kind, _, path = ref[len(MEDIA_SCHEME):].partition("/")
    if kind not in ("image", "file") or not path or ".." in path.split("/"):
        raise ValueError("Malformed media ref")
    return kind, path


def object_key(ref: str, variant: str) -> str:
    kind, path = parse_ref(ref)
    if kind == "file":
        return path
    if variant not in IMAGE_VARIANTS:
        variant = "md"
    return f"{path}/{variant}.webp"


def all_object_keys(ref: str) -> list[str]:
    kind, path = parse_ref(ref)
    if kind == "file":
        return [path]
    return [f"{path}/{v}.webp" for v in IMAGE_VARIANTS]


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _unb64(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def _expiry(now: float | None = None) -> int:
    now = now or time.time()
    ttl = max(1, settings.media_url_ttl_hours) * 3600
    # Round up to the next full hour -> URLs are stable within an hour.
    return int((now + ttl) // 3600 + 1) * 3600


def make_token(ref: str, *, now: float | None = None) -> str:
    body = _b64(json.dumps({"r": ref, "e": _expiry(now)}, separators=(",", ":")).encode())
    return f"{body}.{sign_value('gw|' + body)[:32]}"


def read_token(token: str) -> str | None:
    """Returns the ref for a valid, unexpired token — else None."""
    try:
        body, signature = token.split(".", 1)
    except ValueError:
        return None
    if len(signature) != 32 or not verify_signature_prefix("gw|" + body, signature):
        return None
    try:
        payload = json.loads(_unb64(body))
        ref, expires = payload["r"], int(payload["e"])
        parse_ref(ref)
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        return None
    if expires < time.time():
        return None
    return ref


def verify_signature_prefix(value: str, prefix: str) -> bool:
    import hmac

    return hmac.compare_digest(sign_value(value)[:32], prefix)


def gateway_url(ref: str, variant: str | None = None) -> str:
    kind, _ = parse_ref(ref)
    if kind == "file":
        variant = FILE_VARIANT
    elif variant not in IMAGE_VARIANTS:
        variant = "md"
    return f"{settings.public_base_url}/api/v1/media/v/{make_token(ref)}/{variant}"


def resolve_media_url(value: str | None, variant: str = "md") -> str | None:
    """Single choke point used by every response schema.

    * ``media://`` refs -> fresh signed gateway URL
    * legacy absolute URLs (pre-S3 local files under /uploads) -> host
      rewritten to the current PUBLIC_BASE_URL (old behaviour, kept until
      scripts/migrate_media_to_s3.py has moved them)
    """
    if not value:
        return value
    if is_media_ref(value):
        try:
            return gateway_url(value, variant)
        except ValueError:
            return None
    parsed = urlsplit(value)
    if not parsed.scheme or not parsed.netloc or parsed.scheme == "data":
        return value
    base = urlsplit(settings.public_base_url)
    return urlunsplit((base.scheme, base.netloc, parsed.path, parsed.query, parsed.fragment))


# Kept for callers that only need the verify helper.
__all__ = [
    "MEDIA_SCHEME",
    "IMAGE_VARIANTS",
    "image_ref",
    "file_ref",
    "is_media_ref",
    "parse_ref",
    "object_key",
    "all_object_keys",
    "make_token",
    "read_token",
    "gateway_url",
    "resolve_media_url",
    "verify_signature",
]
