"""Server-side image pipeline: validate -> orient -> strip metadata -> sRGB
-> WebP renditions.

The browser already sends a compressed (~2560px WebP/JPEG) file, so this
step is about *trust* and *delivery*, not squeezing bytes:

* the bytes are decoded with Pillow, so a renamed non-image, a truncated
  file or a decompression bomb is rejected regardless of Content-Type;
* EXIF orientation is applied, then every metadata block (EXIF/GPS/XMP/
  comments) is dropped — renditions are re-encoded from pixels only;
* three WebP renditions are produced (never upscaled): ``lg`` for the
  full-screen / zoom view, ``md`` for profile pages, ``sm`` for cards and
  admin queues. ``lg`` keeps high quality so the big view stays HD.
"""

from __future__ import annotations

import hashlib
import io
from dataclasses import dataclass, field

from PIL import Image, ImageFilter, ImageOps, UnidentifiedImageError

try:  # iPhone HEIC/HEIF uploads — optional dependency.
    from pillow_heif import register_heif_opener

    register_heif_opener()
    HEIF_SUPPORTED = True
except Exception:  # noqa: BLE001 - pillow-heif missing or failed to load
    HEIF_SUPPORTED = False

# ~50 MP is far above any phone camera's output after client compression;
# anything larger is almost certainly a decompression bomb.
MAX_PIXELS = 50_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP", "MPO", "HEIF", "HEIC", "AVIF"}
ALLOWED_IMAGE_MIME = {"image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"}
PDF_MIME = "application/pdf"


@dataclass(frozen=True)
class VariantSpec:
    name: str
    max_edge: int
    quality: int
    sharpen: bool


VARIANTS: tuple[VariantSpec, ...] = (
    VariantSpec("lg", 2560, 86, False),
    VariantSpec("md", 1080, 82, True),
    VariantSpec("sm", 320, 78, True),
)


class InvalidMediaError(ValueError):
    """Raised for anything that is not an acceptable image/document."""


@dataclass
class Rendition:
    name: str
    data: bytes
    width: int
    height: int
    content_type: str = "image/webp"

    @property
    def size(self) -> int:
        return len(self.data)


@dataclass
class ProcessedImage:
    width: int
    height: int
    source_format: str
    sha256: str
    renditions: dict[str, Rendition] = field(default_factory=dict)


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _to_srgb(img: Image.Image) -> Image.Image:
    icc = img.info.get("icc_profile")
    if not icc:
        return img
    try:
        from PIL import ImageCms

        src = ImageCms.ImageCmsProfile(io.BytesIO(icc))
        dst = ImageCms.createProfile("sRGB")
        mode = "RGBA" if img.mode == "RGBA" else "RGB"
        converted = ImageCms.profileToProfile(img.convert(mode), src, dst, outputMode=mode)
        return converted or img
    except Exception:  # noqa: BLE001 - a broken ICC profile must not fail the upload
        return img


def _normalise_mode(img: Image.Image) -> Image.Image:
    has_alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
    if has_alpha:
        rgba = img.convert("RGBA")
        # Keep transparency only if it is actually used.
        if rgba.getchannel("A").getextrema()[0] < 255:
            return rgba
        return rgba.convert("RGB")
    return img.convert("RGB")


def open_image(raw: bytes) -> Image.Image:
    if not raw:
        raise InvalidMediaError("The uploaded file is empty")
    try:
        probe = Image.open(io.BytesIO(raw))
        fmt = (probe.format or "").upper()
        probe.verify()  # structural check; the image must be reopened after verify()
    except Image.DecompressionBombError as exc:
        raise InvalidMediaError("Image dimensions are too large") from exc
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise InvalidMediaError("The uploaded file is not a valid image") from exc
    if fmt not in ALLOWED_IMAGE_FORMATS:
        raise InvalidMediaError(f"Unsupported image format: {fmt or 'unknown'}")
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except Image.DecompressionBombError as exc:
        raise InvalidMediaError("Image dimensions are too large") from exc
    except (OSError, ValueError) as exc:
        raise InvalidMediaError("The uploaded image is corrupt or truncated") from exc
    if img.width * img.height > MAX_PIXELS:
        raise InvalidMediaError("Image dimensions are too large")
    if min(img.width, img.height) < 64:
        raise InvalidMediaError("Image is too small — please upload a clearer photo")
    img.format_hint = fmt  # type: ignore[attr-defined]
    return img


def _render(img: Image.Image, spec: VariantSpec) -> Rendition:
    out = img.copy()
    if max(out.size) > spec.max_edge:
        out.thumbnail((spec.max_edge, spec.max_edge), Image.Resampling.LANCZOS)
        if spec.sharpen:
            # A light unsharp mask after a big downscale keeps faces crisp.
            out = out.filter(ImageFilter.UnsharpMask(radius=0.8, percent=60, threshold=2))
    buf = io.BytesIO()
    # No exif=/icc_profile= passed -> nothing but pixels is written.
    out.save(buf, format="WEBP", quality=spec.quality, method=4)
    return Rendition(name=spec.name, data=buf.getvalue(), width=out.width, height=out.height)


def process_image(raw: bytes) -> ProcessedImage:
    img = open_image(raw)
    fmt = getattr(img, "format_hint", img.format or "")
    img = ImageOps.exif_transpose(img)
    img = _to_srgb(img)
    img = _normalise_mode(img)
    result = ProcessedImage(width=img.width, height=img.height, source_format=fmt, sha256=sha256_hex(raw))
    for spec in VARIANTS:
        result.renditions[spec.name] = _render(img, spec)
    return result


def validate_pdf(raw: bytes) -> None:
    if not raw:
        raise InvalidMediaError("The uploaded file is empty")
    if not raw.startswith(b"%PDF-"):
        raise InvalidMediaError("The uploaded file is not a valid PDF")
    if b"%%EOF" not in raw[-2048:]:
        raise InvalidMediaError("The uploaded PDF is incomplete")


def sniff_kind(raw: bytes) -> str:
    """'pdf' or 'image' based on the actual bytes, never the file name."""
    return "pdf" if raw[:5] == b"%PDF-" else "image"
