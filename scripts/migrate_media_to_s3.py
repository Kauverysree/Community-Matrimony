"""Move every pre-S3 member media file into the media storage (S3).

Before the S3 pipeline, the auth service wrote uploads to its local
``uploads/`` folder and stored absolute URLs like
``http://localhost:8001/uploads/selfies/<profile>_<ts>.jpg`` in:

    profiles.selfie_url, profiles.profile_picture_url,
    profiles.horoscope_pdf_url, profiles.cover_photo_url,
    profile_photos.url

This script, for each such URL, reads the local file, runs it through the
same pipeline as a new upload (validate, strip EXIF/GPS, sm/md/lg WebP or
PDF), stores it via MediaService, and rewrites the column to the new
``media://`` ref. Older selfie captures (selfie history) are migrated too.

* Idempotent - values that are already ``media://`` refs are skipped, and
  history files already migrated (same SHA-256) are skipped.
* ``--dry-run`` prints what would happen and changes nothing.
* ``--delete-local`` removes each local file after it was migrated.

Run with the backend venv active, AFTER filling in the
AWS settings in backend/.env:

    cd backend
    venv\\Scripts\\activate
    python ..\\..\\scripts\\migrate_media_to_s3.py --dry-run
    python ..\\..\\scripts\\migrate_media_to_s3.py
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

AUTH_SERVICE_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(AUTH_SERVICE_DIR))
os.chdir(AUTH_SERVICE_DIR)  # so .env and relative UPLOAD_DIR resolve like the service

from sqlalchemy import select  # noqa: E402

from app.modules.auth.core.config import settings  # noqa: E402
from app.modules.auth.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.modules.auth.media.processing import sha256_hex  # noqa: E402
from app.modules.auth.media.service import MediaService  # noqa: E402
from app.modules.auth.media.storage import get_storage  # noqa: E402
from app.modules.auth.media.urls import is_media_ref  # noqa: E402
from app.modules.auth.models.media_asset import MediaAsset  # noqa: E402
from app.modules.auth.models.profile import Profile  # noqa: E402
from app.modules.auth.models.profile_media import ProfilePhoto  # noqa: E402

PROFILE_FIELDS = {
    "selfie_url": "selfie",
    "profile_picture_url": "profile_picture",
    "horoscope_pdf_url": "horoscope",
    "cover_photo_url": "profile_picture",
}


def local_path_for(url: str | None) -> Path | None:
    """/uploads/<subdir>/<file> URL -> file under settings.upload_dir."""
    if not url or is_media_ref(url):
        return None
    path = urlsplit(url).path
    marker = "/uploads/"
    if marker not in path:
        return None
    relative = path.split(marker, 1)[1]
    if ".." in Path(relative).parts:
        return None
    return Path(settings.upload_dir) / relative


class Stats:
    def __init__(self) -> None:
        self.migrated = 0
        self.skipped = 0
        self.missing = 0
        self.failed = 0

    def line(self) -> str:
        return f"migrated={self.migrated} skipped={self.skipped} missing_files={self.missing} failed={self.failed}"


async def migrate(dry_run: bool, delete_local: bool) -> Stats:
    stats = Stats()
    storage = get_storage()
    print(f"Storage backend: {storage.name}" + (f" (bucket {settings.aws_s3_bucket})" if storage.name == "s3" else ""))
    if storage.name != "s3":
        print("WARNING: S3 is not configured - files would be copied into the LOCAL media folder.")
        print("         Fill AWS_S3_BUCKET / AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY in .env first.")
    migrated_files: list[Path] = []

    async with AsyncSessionLocal() as session:
        media = MediaService(session)
        profiles = (await session.execute(select(Profile))).scalars().all()
        print(f"Profiles to scan: {len(profiles)}")

        for profile in profiles:
            url_to_ref: dict[str, str] = {}

            async def convert(url: str | None, purpose: str) -> str | None:
                if not url or is_media_ref(url):
                    stats.skipped += 1 if url else 0
                    return url
                if url in url_to_ref:
                    return url_to_ref[url]
                path = local_path_for(url)
                if not path or not path.is_file():
                    print(f"  ! {profile.profile_code}: file missing for {url}")
                    stats.missing += 1
                    return url
                if dry_run:
                    print(f"  would migrate {profile.profile_code} {purpose}: {path}")
                    stats.migrated += 1
                    return url
                try:
                    asset = await media.store_bytes(
                        raw=path.read_bytes(), profile=profile, purpose=purpose, uploaded_by=None
                    )
                except Exception as exc:  # noqa: BLE001 - report and keep going
                    print(f"  x {profile.profile_code}: {path.name} failed: {exc}")
                    stats.failed += 1
                    return url
                asset.created_at = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
                url_to_ref[url] = asset.ref
                migrated_files.append(path)
                stats.migrated += 1
                print(f"  ✓ {profile.profile_code} {purpose}: {path.name} -> {asset.ref}")
                return asset.ref

            # Gallery photos first, so profile_picture_url (usually a copy of
            # the primary photo's URL) re-uses the same migrated object.
            photos = (
                await session.execute(select(ProfilePhoto).where(ProfilePhoto.profile_id == profile.id))
            ).scalars().all()
            for photo in photos:
                photo.url = await convert(photo.url, "gallery_photo")

            for field, purpose in PROFILE_FIELDS.items():
                setattr(profile, field, await convert(getattr(profile, field), purpose))

            # Selfie history: older captures that are no longer selfie_url.
            history_dir = Path(settings.upload_dir) / "selfies"
            if history_dir.is_dir():
                existing = {
                    a.sha256
                    for a in (
                        await session.execute(
                            select(MediaAsset).where(MediaAsset.profile_id == profile.id, MediaAsset.purpose == "selfie")
                        )
                    ).scalars()
                }
                for path in sorted(history_dir.glob(f"{profile.id}_*.jpg")):
                    if path in migrated_files:
                        continue
                    raw = path.read_bytes()
                    if sha256_hex(raw) in existing:
                        stats.skipped += 1
                        continue
                    if dry_run:
                        print(f"  would migrate {profile.profile_code} selfie-history: {path.name}")
                        stats.migrated += 1
                        continue
                    try:
                        asset = await media.store_bytes(raw=raw, profile=profile, purpose="selfie", uploaded_by=None)
                        asset.created_at = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
                        migrated_files.append(path)
                        stats.migrated += 1
                    except Exception as exc:  # noqa: BLE001
                        print(f"  x {profile.profile_code}: history {path.name} failed: {exc}")
                        stats.failed += 1

            if not dry_run:
                await session.commit()

    await engine.dispose()

    if delete_local and not dry_run:
        for path in migrated_files:
            path.unlink(missing_ok=True)
        print(f"Deleted {len(migrated_files)} migrated local files.")
    return stats


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrate legacy local media into S3 (idempotent).")
    parser.add_argument("--dry-run", action="store_true", help="Show what would be migrated; change nothing.")
    parser.add_argument("--delete-local", action="store_true", help="Delete local files after migrating them.")
    args = parser.parse_args()
    stats = asyncio.run(migrate(args.dry_run, args.delete_local))
    print(("DRY RUN - " if args.dry_run else "") + stats.line())


if __name__ == "__main__":
    main()
