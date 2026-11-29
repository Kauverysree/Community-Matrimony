from datetime import datetime, timezone
from pathlib import Path

from app.modules.horoscope.core import settings
from app.modules.horoscope.media_storage import normalise_logo, put_branding, s3_enabled
from app.modules.horoscope.schemas import decode_logo_data_url


def save_template_logo(data_url: str, *, subdir: str = "horoscope-template-logos") -> str:
    """Stores a new, uniquely-named logo per upload.

    With S3 configured the file goes to the private bucket and the returned
    URL is this service's stable /media/branding/<file> redirect (see
    app/media_storage.py). Without S3 it falls back to local disk, served
    under PUBLIC_BASE_URL/uploads/<subdir>/<filename>."""
    raw = decode_logo_data_url(data_url)
    data, extension, content_type = normalise_logo(raw)
    filename = f"{int(datetime.now(timezone.utc).timestamp() * 1000)}.{extension}"
    if s3_enabled():
        return put_branding(filename, data, content_type)
    target_dir = Path(settings.upload_dir) / subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / filename).write_bytes(data)
    return f"{settings.public_base_url}/uploads/{subdir}/{filename}"
