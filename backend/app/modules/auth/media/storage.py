"""Blob storage for every member media file (selfies, gallery photos,
profile pictures, horoscope files).

Two interchangeable backends behind one small interface:

* ``S3Storage``  – private AWS S3 bucket. Uploads go browser -> S3 directly
  through a presigned POST; reads are 302 redirects to short-lived presigned
  GET URLs. Nothing in the bucket is ever public.
* ``LocalStorage`` – plain files under ``settings.media_local_dir``. Used in
  development when no AWS keys are configured, and by the test-suite. It
  mimics the S3 flow (a "presigned" POST to this service + signed reads) so
  the frontend code path is identical in both modes.

All calls here are blocking (boto3 / file IO); callers run them through
``anyio.to_thread.run_sync`` (see app/media/service.py) so the event loop is
never blocked.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import time
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Protocol

from app.modules.auth.core.config import settings
from app.modules.auth.core.logging import get_logger

logger = get_logger(__name__)

IMMUTABLE_CACHE_CONTROL = "private, max-age=31536000, immutable"


@dataclass(frozen=True)
class PresignedPost:
    url: str
    fields: dict[str, str]


class StorageBackend(Protocol):
    name: str

    def put_bytes(self, key: str, data: bytes, content_type: str, cache_control: str = IMMUTABLE_CACHE_CONTROL) -> None: ...

    def get_bytes(self, key: str) -> bytes: ...

    def head_size(self, key: str) -> int | None: ...

    def delete_keys(self, keys: list[str]) -> None: ...

    def delete_prefix(self, prefix: str) -> None: ...

    def presign_post(self, key: str, content_type: str, max_bytes: int, expires_in: int) -> PresignedPost: ...

    def presign_get(self, key: str, expires_in: int, download_name: str | None = None) -> str: ...


def _media_signing_key() -> bytes:
    # Derived from the JWT secret so no extra secret has to be configured,
    # but domain-separated so a media signature can never be replayed as a
    # JWT signature (or vice versa).
    return hashlib.sha256(b"cm-media-v1:" + settings.jwt_secret_key.encode()).digest()


def sign_value(value: str) -> str:
    return hmac.new(_media_signing_key(), value.encode(), hashlib.sha256).hexdigest()


def verify_signature(value: str, signature: str) -> bool:
    return hmac.compare_digest(sign_value(value), signature)


# --------------------------------------------------------------------------- S3


class S3Storage:
    name = "s3"

    def __init__(self) -> None:
        import boto3  # imported lazily so local mode never needs boto3 configured
        from botocore.config import Config

        kwargs: dict = {
            "region_name": settings.aws_region,
            "config": Config(signature_version="s3v4", s3={"addressing_style": "virtual"}, retries={"max_attempts": 3}),
        }
        if settings.aws_access_key_id and settings.aws_secret_access_key:
            kwargs["aws_access_key_id"] = settings.aws_access_key_id
            kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
        if settings.aws_s3_endpoint_url:
            kwargs["endpoint_url"] = settings.aws_s3_endpoint_url
        self.client = boto3.client("s3", **kwargs)
        self.bucket = settings.aws_s3_bucket
        if not self.bucket:
            raise RuntimeError("STORAGE_BACKEND=s3 but AWS_S3_BUCKET is not set")

    def put_bytes(self, key: str, data: bytes, content_type: str, cache_control: str = IMMUTABLE_CACHE_CONTROL) -> None:
        self.client.put_object(
            Bucket=self.bucket,
            Key=key,
            Body=data,
            ContentType=content_type,
            CacheControl=cache_control,
            ServerSideEncryption="AES256",
        )

    def get_bytes(self, key: str) -> bytes:
        response = self.client.get_object(Bucket=self.bucket, Key=key)
        return response["Body"].read()

    def head_size(self, key: str) -> int | None:
        from botocore.exceptions import ClientError

        try:
            response = self.client.head_object(Bucket=self.bucket, Key=key)
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") in ("404", "NoSuchKey", "NotFound"):
                return None
            raise
        return int(response["ContentLength"])

    def delete_keys(self, keys: list[str]) -> None:
        for start in range(0, len(keys), 1000):
            chunk = keys[start : start + 1000]
            if chunk:
                self.client.delete_objects(
                    Bucket=self.bucket, Delete={"Objects": [{"Key": k} for k in chunk], "Quiet": True}
                )

    def delete_prefix(self, prefix: str) -> None:
        paginator = self.client.get_paginator("list_objects_v2")
        keys: list[str] = []
        for page in paginator.paginate(Bucket=self.bucket, Prefix=prefix):
            keys.extend(obj["Key"] for obj in page.get("Contents", []))
        self.delete_keys(keys)

    def presign_post(self, key: str, content_type: str, max_bytes: int, expires_in: int) -> PresignedPost:
        post = self.client.generate_presigned_post(
            Bucket=self.bucket,
            Key=key,
            Fields={"Content-Type": content_type},
            Conditions=[
                {"Content-Type": content_type},
                ["content-length-range", 1, max_bytes],
            ],
            ExpiresIn=expires_in,
        )
        return PresignedPost(url=post["url"], fields={k: str(v) for k, v in post["fields"].items()})

    def presign_get(self, key: str, expires_in: int, download_name: str | None = None) -> str:
        params: dict = {"Bucket": self.bucket, "Key": key}
        if download_name:
            params["ResponseContentDisposition"] = f'inline; filename="{download_name}"'
        return self.client.generate_presigned_url("get_object", Params=params, ExpiresIn=expires_in)


# ------------------------------------------------------------------------ Local


class LocalStorage:
    """Filesystem stand-in for S3. Keys map 1:1 to paths under root."""

    name = "local"

    def __init__(self, root: str | os.PathLike[str] | None = None) -> None:
        self.root = Path(root or settings.media_local_dir).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def path_for(self, key: str) -> Path:
        path = (self.root / key).resolve()
        # Never let a crafted key escape the media root.
        if self.root not in path.parents and path != self.root:
            raise ValueError("Invalid storage key")
        return path

    def put_bytes(self, key: str, data: bytes, content_type: str, cache_control: str = IMMUTABLE_CACHE_CONTROL) -> None:
        path = self.path_for(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(path.suffix + ".part")
        tmp.write_bytes(data)
        tmp.replace(path)

    def get_bytes(self, key: str) -> bytes:
        return self.path_for(key).read_bytes()

    def head_size(self, key: str) -> int | None:
        path = self.path_for(key)
        return path.stat().st_size if path.is_file() else None

    def delete_keys(self, keys: list[str]) -> None:
        for key in keys:
            try:
                self.path_for(key).unlink(missing_ok=True)
            except ValueError:
                continue

    def delete_prefix(self, prefix: str) -> None:
        base = self.path_for(prefix.rstrip("/"))
        if base.is_dir():
            for path in sorted(base.rglob("*"), reverse=True):
                if path.is_file():
                    path.unlink(missing_ok=True)
                else:
                    path.rmdir()
            base.rmdir()
        elif base.is_file():
            base.unlink(missing_ok=True)

    def presign_post(self, key: str, content_type: str, max_bytes: int, expires_in: int) -> PresignedPost:
        expires = int(time.time()) + expires_in
        payload = f"post|{key}|{content_type}|{max_bytes}|{expires}"
        return PresignedPost(
            url=f"{settings.public_base_url}/api/v1/media/local-upload",
            fields={
                "key": key,
                "Content-Type": content_type,
                "max_bytes": str(max_bytes),
                "expires": str(expires),
                "signature": sign_value(payload),
            },
        )

    @staticmethod
    def verify_post_fields(fields: dict[str, str]) -> tuple[str, str, int]:
        try:
            key = fields["key"]
            content_type = fields["Content-Type"]
            max_bytes = int(fields["max_bytes"])
            expires = int(fields["expires"])
            signature = fields["signature"]
        except (KeyError, ValueError) as exc:
            raise PermissionError("Malformed upload form") from exc
        if expires < int(time.time()):
            raise PermissionError("Upload URL has expired")
        if not verify_signature(f"post|{key}|{content_type}|{max_bytes}|{expires}", signature):
            raise PermissionError("Upload signature mismatch")
        return key, content_type, max_bytes

    def presign_get(self, key: str, expires_in: int, download_name: str | None = None) -> str:
        expires = int(time.time()) + expires_in
        signature = sign_value(f"get|{key}|{expires}")
        return f"{settings.public_base_url}/api/v1/media/local-file/{key}?expires={expires}&signature={signature}"

    @staticmethod
    def verify_get(key: str, expires: int, signature: str) -> bool:
        return expires >= int(time.time()) and verify_signature(f"get|{key}|{expires}", signature)


# ----------------------------------------------------------------------- Access

_override: StorageBackend | None = None


@lru_cache
def _build_storage() -> StorageBackend:
    backend = settings.resolved_storage_backend
    if backend == "s3":
        storage: StorageBackend = S3Storage()
        logger.info("media storage backend: s3 (bucket=%s region=%s)", settings.aws_s3_bucket, settings.aws_region)
    else:
        storage = LocalStorage()
        logger.info("media storage backend: local (dir=%s) — set AWS_S3_BUCKET/AWS keys to use S3", settings.media_local_dir)
    return storage


def get_storage() -> StorageBackend:
    return _override or _build_storage()


def set_storage_override(storage: StorageBackend | None) -> None:
    """Tests swap in a moto-backed S3Storage or a tmp LocalStorage."""
    global _override
    _override = storage
