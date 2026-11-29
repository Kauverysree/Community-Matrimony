"""S3 media pipeline (app/media/, app/api/v1/media.py).

Runs against both backends:
* LocalStorage in a tmp dir (full HTTP round-trip incl. the local
  "presigned" POST and the signed local-file read), and
* S3Storage against moto's in-memory S3 (presigned POST shape, renditions
  in the bucket, staging object cleanup, 302 to a presigned S3 GET).

Covers: intent -> upload -> complete -> gateway URL -> delete, ownership
rules, staff uploads, content validation (non-images, spoofed type,
oversize), EXIF/GPS stripping, no upscaling, legacy base64 endpoints
landing in storage, and the selfie reject reason.
"""

import io
import uuid
from urllib.parse import urlsplit

import pytest
from PIL import Image
from sqlalchemy import select

from app.modules.auth.core.config import settings
from app.modules.auth.core.security import hash_password
from app.modules.auth.media import storage as storage_module
from app.modules.auth.media.storage import LocalStorage
from tests.auth.conftest import unique_email

pytestmark = pytest.mark.asyncio

PASSWORD = "MediaPass123"


# --------------------------------------------------------------------------- helpers


def jpeg_bytes(width=3000, height=2000, *, with_gps=True, orientation=None) -> bytes:
    img = Image.new("RGB", (width, height), (180, 110, 90))
    for x in range(0, width, 40):
        img.putpixel((x, height // 2), (10, 10, 10))
    exif = Image.Exif()
    exif[0x010F] = "UnitTestCam"
    if orientation:
        exif[0x0112] = orientation
    if with_gps:
        exif[0x8825] = {1: "N", 2: (12.0, 58.0, 0.0), 3: "E", 4: (77.0, 35.0, 0.0)}
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=90, exif=exif)
    return buf.getvalue()


def pdf_bytes() -> bytes:
    return b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"


async def _seed_role(client, role_name: str, permission_codes: list[str]):
    from app.modules.auth.models.permission import Permission
    from app.modules.auth.models.role import Role
    from app.modules.auth.models.role_permission import RolePermission

    async with client.session_factory() as session:
        role = (await session.execute(select(Role).where(Role.name == role_name))).scalar_one_or_none()
        if not role:
            role = Role(name=role_name, description=role_name)
            session.add(role)
            await session.flush()
        for code in permission_codes:
            perm = (await session.execute(select(Permission).where(Permission.code == code))).scalar_one_or_none()
            if not perm:
                perm = Permission(code=code, description=code)
                session.add(perm)
                await session.flush()
            exists = (
                await session.execute(
                    select(RolePermission).where(RolePermission.role_id == role.id, RolePermission.permission_id == perm.id)
                )
            ).scalar_one_or_none()
            if not exists:
                session.add(RolePermission(role_id=role.id, permission_id=perm.id))
        await session.commit()
        return role.id


async def _login(client, email: str) -> dict:
    resp = await client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['tokens']['access_token']}"}


async def make_member(client, profile_type="bride") -> tuple[dict, str]:
    """Creates a member User + linked Profile directly (no bride-service
    sync involved) and returns (auth headers, profile_id)."""
    from app.modules.auth.models.profile import Profile
    from app.modules.auth.models.user import User
    from app.modules.auth.models.user_role import UserRole

    role_id = await _seed_role(client, "user", ["profiles:browse"])
    email = unique_email()
    async with client.session_factory() as session:
        user = User(email=email, hashed_password=hash_password(PASSWORD))
        session.add(user)
        await session.flush()
        session.add(UserRole(user_id=user.id, role_id=role_id))
        profile = Profile(
            profile_code=f"T{uuid.uuid4().hex[:10].upper()}",
            profile_type=profile_type,
            name="Media Tester",
            user_id=user.id,
            email=email,
            community="Mudhaliyar",
            district="Coimbatore",
        )
        session.add(profile)
        await session.commit()
        profile_id = str(profile.id)
    return await _login(client, email), profile_id


async def make_staff(client, *, community=None, district=None) -> dict:
    from app.modules.auth.models.user import User
    from app.modules.auth.models.user_role import UserRole

    role_id = await _seed_role(client, "admin", ["profiles:read", "profiles:manage"])
    email = unique_email()
    async with client.session_factory() as session:
        user = User(email=email, hashed_password=hash_password(PASSWORD), community=community, district=district)
        session.add(user)
        await session.flush()
        session.add(UserRole(user_id=user.id, role_id=role_id))
        await session.commit()
    return await _login(client, email)


def gateway_path(url: str) -> str:
    """Path inside the auth module: drops the /auth mount prefix that the
    module's public URLs carry, since the tests call the module app directly."""
    path = urlsplit(url).path
    prefix = urlsplit(settings.public_base_url).path.rstrip("/")
    return path[len(prefix):] if prefix and path.startswith(prefix + "/") else path


async def upload_via_api(client, headers, *, purpose, data: bytes, content_type: str, profile_id=None, storage=None):
    body = {"purpose": purpose, "content_type": content_type, "size": len(data)}
    if profile_id:
        body["profile_id"] = profile_id
    intent = await client.post("/api/v1/media/uploads", json=body, headers=headers)
    assert intent.status_code == 201, intent.text
    intent = intent.json()
    if intent["storage"] == "local":
        # Same multipart shape the browser sends to S3.
        resp = await client.post(
            gateway_path(intent["url"]),
            data=intent["fields"],
            files={"file": ("upload", data, content_type)},
        )
        assert resp.status_code == 204, resp.text
    else:
        # moto intercepts boto3, not raw HTTP — stage the object the way
        # S3 would after the browser's presigned POST.
        storage.put_bytes(intent["fields"]["key"], data, content_type)
    complete = await client.post(f"/api/v1/media/uploads/{intent['upload_id']}/complete", headers=headers)
    return intent, complete


# --------------------------------------------------------------------------- fixtures


@pytest.fixture(autouse=True)
def _quiet_notifications(monkeypatch):
    from app.modules.auth.services.notification_client import notification_client

    sent: list[dict] = []

    async def _fake_push(recipient_id, **kwargs):
        sent.append({"recipient_id": recipient_id, **kwargs})

    monkeypatch.setattr(notification_client, "send_member_push", _fake_push)
    return sent


@pytest.fixture
def local_storage(tmp_path):
    store = LocalStorage(tmp_path / "media")
    storage_module.set_storage_override(store)
    yield store
    storage_module.set_storage_override(None)


@pytest.fixture
def s3_storage(monkeypatch):
    moto = pytest.importorskip("moto")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "testing")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "testing")
    monkeypatch.setenv("AWS_DEFAULT_REGION", "ap-south-1")
    monkeypatch.setattr(settings, "aws_s3_bucket", "cm-media-test")
    monkeypatch.setattr(settings, "aws_region", "ap-south-1")
    monkeypatch.setattr(settings, "aws_access_key_id", "testing")
    monkeypatch.setattr(settings, "aws_secret_access_key", "testing")
    monkeypatch.setattr(settings, "aws_s3_endpoint_url", "")
    with moto.mock_aws():
        import boto3

        boto3.client("s3", region_name="ap-south-1").create_bucket(
            Bucket="cm-media-test", CreateBucketConfiguration={"LocationConstraint": "ap-south-1"}
        )
        store = storage_module.S3Storage()
        storage_module.set_storage_override(store)
        yield store
        storage_module.set_storage_override(None)


# --------------------------------------------------------------------------- local backend


async def test_local_selfie_upload_end_to_end(client, local_storage):
    headers, profile_id = await make_member(client)
    raw = jpeg_bytes(orientation=6)

    intent, complete = await upload_via_api(client, headers, purpose="selfie", data=raw, content_type="image/jpeg")
    assert complete.status_code == 200, complete.text
    body = complete.json()

    profile = body["profile"]
    assert profile["id"] == profile_id
    assert profile["selfie_status"] == "pending_review"
    assert profile["is_selfie_verified"] is False
    assert "/api/v1/media/v/" in profile["selfie_url"] and profile["selfie_url"].endswith("/md")
    # orientation 6 -> rotated to portrait; width/height recorded
    assert (body["asset"]["width"], body["asset"]["height"]) == (2000, 3000)

    # Staging object is gone, renditions exist.
    assert local_storage.head_size(f"tmp/uploads/{intent['upload_id']}") is None

    # Gateway -> 302 -> signed local file -> webp without EXIF/GPS.
    for variant, max_edge in (("sm", 320), ("md", 1080), ("lg", 2560)):
        url = profile["selfie_url"].rsplit("/", 1)[0] + f"/{variant}"
        redirect = await client.get(gateway_path(url))
        assert redirect.status_code == 302
        target = urlsplit(redirect.headers["location"])
        img_resp = await client.get(f"{gateway_path(target.geturl())}?{target.query}")
        assert img_resp.status_code == 200
        assert img_resp.headers["content-type"] == "image/webp"
        img = Image.open(io.BytesIO(img_resp.content))
        assert img.format == "WEBP"
        assert max(img.size) == min(max_edge, 3000)
        assert not img.getexif()  # EXIF + GPS stripped
        assert "exif" not in img.info


async def test_local_upload_rejects_tampered_form(client, local_storage):
    headers, _ = await make_member(client)
    raw = jpeg_bytes()
    intent = (
        await client.post(
            "/api/v1/media/uploads",
            json={"purpose": "selfie", "content_type": "image/jpeg", "size": len(raw)},
            headers=headers,
        )
    ).json()
    fields = {**intent["fields"], "max_bytes": str(50 * 1024 * 1024)}
    resp = await client.post("/api/v1/media/local-upload", data=fields, files={"file": ("x", raw, "image/jpeg")})
    assert resp.status_code == 403


async def test_small_image_is_not_upscaled(client, local_storage):
    headers, _ = await make_member(client)
    buf = io.BytesIO()
    Image.new("RGB", (800, 600), (20, 30, 40)).save(buf, "PNG")
    _, complete = await upload_via_api(client, headers, purpose="gallery_photo", data=buf.getvalue(), content_type="image/png")
    assert complete.status_code == 200, complete.text
    from app.modules.auth.models.media_asset import MediaAsset

    async with client.session_factory() as session:
        asset = await session.get(MediaAsset, uuid.UUID(complete.json()["asset"]["id"]))
        assert asset.variants["lg"]["w"] == 800 and asset.variants["md"]["w"] == 800
        assert asset.variants["sm"]["w"] == 320


async def test_non_image_with_image_content_type_is_rejected(client, local_storage):
    headers, _ = await make_member(client)
    fake = b"this is definitely not a jpeg" * 50
    _, complete = await upload_via_api(client, headers, purpose="selfie", data=fake, content_type="image/jpeg")
    assert complete.status_code == 422
    assert "not a valid image" in complete.json()["error"]["message"]


async def test_intent_validation(client, local_storage):
    headers, _ = await make_member(client)
    too_big = await client.post(
        "/api/v1/media/uploads",
        json={"purpose": "selfie", "content_type": "image/jpeg", "size": 50 * 1024 * 1024},
        headers=headers,
    )
    assert too_big.status_code == 422

    pdf_selfie = await client.post(
        "/api/v1/media/uploads",
        json={"purpose": "selfie", "content_type": "application/pdf", "size": 1000},
        headers=headers,
    )
    assert pdf_selfie.status_code == 422

    exe = await client.post(
        "/api/v1/media/uploads",
        json={"purpose": "gallery_photo", "content_type": "application/x-msdownload", "size": 1000},
        headers=headers,
    )
    assert exe.status_code == 422

    anon = await client.post("/api/v1/media/uploads", json={"purpose": "selfie", "content_type": "image/jpeg", "size": 10})
    assert anon.status_code == 401


async def test_horoscope_pdf_upload_and_replace(client, local_storage):
    headers, _ = await make_member(client)
    _, complete = await upload_via_api(client, headers, purpose="horoscope", data=pdf_bytes(), content_type="application/pdf")
    assert complete.status_code == 200, complete.text
    url = complete.json()["profile"]["horoscope_pdf_url"]
    assert url.endswith("/file")
    redirect = await client.get(gateway_path(url))
    assert redirect.status_code == 302
    target = urlsplit(redirect.headers["location"])
    file_resp = await client.get(f"{gateway_path(target.geturl())}?{target.query}")
    assert file_resp.status_code == 200 and file_resp.content.startswith(b"%PDF-")

    # Replacing the horoscope deletes the old object.
    old_key = target.path.split("/local-file/", 1)[1]
    _, again = await upload_via_api(client, headers, purpose="horoscope", data=jpeg_bytes(1200, 1600), content_type="image/jpeg")
    assert again.status_code == 200
    assert again.json()["profile"]["horoscope_pdf_url"].endswith("/lg")
    assert local_storage.head_size(old_key) is None


async def test_member_cannot_complete_someone_elses_upload(client, local_storage):
    alice, _ = await make_member(client)
    bob, _ = await make_member(client, "groom")
    raw = jpeg_bytes()
    intent = (
        await client.post(
            "/api/v1/media/uploads", json={"purpose": "selfie", "content_type": "image/jpeg", "size": len(raw)}, headers=alice
        )
    ).json()
    await client.post(gateway_path(intent["url"]), data=intent["fields"], files={"file": ("x", raw, "image/jpeg")})
    hijack = await client.post(f"/api/v1/media/uploads/{intent['upload_id']}/complete", headers=bob)
    assert hijack.status_code == 404


async def test_member_profile_id_is_ignored(client, local_storage):
    """A member can't aim an upload at another profile by passing profile_id."""
    alice, alice_profile = await make_member(client)
    _, bob_profile = await make_member(client, "groom")
    _, complete = await upload_via_api(
        client, alice, purpose="selfie", data=jpeg_bytes(), content_type="image/jpeg", profile_id=bob_profile
    )
    assert complete.status_code == 200
    assert complete.json()["profile"]["id"] == alice_profile


async def test_staff_gallery_upload_is_auto_approved_and_primary(client, local_storage):
    _, profile_id = await make_member(client)
    staff = await make_staff(client)
    _, complete = await upload_via_api(
        client, staff, purpose="gallery_photo", data=jpeg_bytes(), content_type="image/jpeg", profile_id=profile_id
    )
    assert complete.status_code == 200, complete.text
    photo = complete.json()["photo"]
    assert photo["status"] == "approved" and photo["is_primary"] is True

    detail = await client.get(f"/api/v1/profiles/{profile_id}", headers=staff)
    assert "/api/v1/media/v/" in detail.json()["profile_picture_url"]


async def test_scoped_staff_cannot_upload_out_of_scope(client, local_storage):
    _, profile_id = await make_member(client)  # Mudhaliyar / Coimbatore
    other_scope = await make_staff(client, community="Iyer", district="Chennai")
    resp = await client.post(
        "/api/v1/media/uploads",
        json={"purpose": "gallery_photo", "content_type": "image/jpeg", "size": 1000, "profile_id": profile_id},
        headers=other_scope,
    )
    assert resp.status_code == 403


async def test_member_gallery_upload_waits_for_review_then_delete_removes_objects(client, local_storage):
    headers, _ = await make_member(client)
    _, complete = await upload_via_api(client, headers, purpose="gallery_photo", data=jpeg_bytes(), content_type="image/jpeg")
    photo = complete.json()["photo"]
    assert photo["status"] == "pending_review"

    from app.modules.auth.models.media_asset import MediaAsset

    async with client.session_factory() as session:
        asset = await session.get(MediaAsset, uuid.UUID(complete.json()["asset"]["id"]))
        keys = [v["key"] for v in asset.variants.values()]
    assert all(local_storage.head_size(k) for k in keys)

    deleted = await client.delete(f"/api/v1/profiles/me/photos/{photo['id']}", headers=headers)
    assert deleted.status_code == 204
    assert all(local_storage.head_size(k) is None for k in keys)


async def test_gateway_rejects_tampered_and_garbage_tokens(client, local_storage):
    headers, _ = await make_member(client)
    _, complete = await upload_via_api(client, headers, purpose="selfie", data=jpeg_bytes(), content_type="image/jpeg")
    url = complete.json()["profile"]["selfie_url"]
    token = url.split("/v/")[1].split("/")[0]
    body, sig = token.split(".")
    forged = f"{body}.{'0' * len(sig)}"
    assert (await client.get(f"/api/v1/media/v/{forged}/md")).status_code == 404
    assert (await client.get("/api/v1/media/v/garbage/md")).status_code == 404
    assert (await client.get(f"/api/v1/media/v/{token}/xl")).status_code == 404


async def test_legacy_base64_selfie_endpoint_stores_in_media_storage(client, local_storage):
    import base64

    headers, _ = await make_member(client)
    data_url = "data:image/jpeg;base64," + base64.b64encode(jpeg_bytes(1600, 1200)).decode()
    resp = await client.post("/api/v1/profiles/me/selfie", json={"image_base64": data_url}, headers=headers)
    assert resp.status_code == 200, resp.text
    assert "/api/v1/media/v/" in resp.json()["selfie_url"]

    history = await client.get("/api/v1/profiles/me/selfie-history", headers=headers)
    assert history.status_code == 200
    assert len(history.json()) == 1 and "/api/v1/media/v/" in history.json()[0]["url"]


async def test_reject_selfie_with_reason_and_notification(client, local_storage, _quiet_notifications):
    headers, profile_id = await make_member(client)
    await upload_via_api(client, headers, purpose="selfie", data=jpeg_bytes(), content_type="image/jpeg")
    staff = await make_staff(client)
    resp = await client.post(
        f"/api/v1/profiles/{profile_id}/reject-selfie", json={"reason": "Face not clearly visible"}, headers=staff
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["selfie_status"] == "rejected"
    assert resp.json()["selfie_rejection_reason"] == "Face not clearly visible"
    assert any(n["type"] == "selfie_rejected" for n in _quiet_notifications)

    # Body is optional (older frontend builds post nothing).
    approve = await client.post(f"/api/v1/profiles/{profile_id}/verify-selfie", headers=staff)
    assert approve.status_code == 200
    assert approve.json()["selfie_rejection_reason"] is None


# --------------------------------------------------------------------------- S3 backend (moto)


async def test_s3_presigned_post_and_renditions(client, s3_storage):
    headers, profile_id = await make_member(client)
    raw = jpeg_bytes()
    intent, complete = await upload_via_api(
        client, headers, purpose="gallery_photo", data=raw, content_type="image/jpeg", storage=s3_storage
    )
    assert intent["storage"] == "s3"
    assert "amazonaws.com" in intent["url"] or "s3" in intent["url"]
    assert intent["fields"]["key"] == f"tmp/uploads/{intent['upload_id']}"
    assert intent["fields"]["Content-Type"] == "image/jpeg"
    assert "policy" in {k.lower() for k in intent["fields"]}
    assert complete.status_code == 200, complete.text

    # Staging object deleted; three renditions under media/<type>/<profile>/...
    assert s3_storage.head_size(intent["fields"]["key"]) is None
    listing = s3_storage.client.list_objects_v2(Bucket="cm-media-test", Prefix=f"media/bride/{profile_id}/gallery_photo/")
    keys = sorted(o["Key"].rsplit("/", 1)[-1] for o in listing.get("Contents", []))
    assert keys == ["lg.webp", "md.webp", "sm.webp"]

    head = s3_storage.client.head_object(Bucket="cm-media-test", Key=listing["Contents"][0]["Key"])
    assert head["ContentType"] == "image/webp"
    assert "immutable" in head["CacheControl"]

    lg = s3_storage.get_bytes(next(o["Key"] for o in listing["Contents"] if o["Key"].endswith("lg.webp")))
    img = Image.open(io.BytesIO(lg))
    assert max(img.size) == 2560 and not img.getexif()

    # Gateway -> 302 to a presigned S3 GET (bucket stays private).
    photo_url = complete.json()["photo"]["url"]
    redirect = await client.get(gateway_path(photo_url.rsplit("/", 1)[0] + "/lg"))
    assert redirect.status_code == 302
    location = redirect.headers["location"]
    assert "cm-media-test" in location and "X-Amz-Signature" in location and location.split("?")[0].endswith("/lg.webp")


async def test_s3_missing_staged_object_fails_cleanly(client, s3_storage):
    headers, _ = await make_member(client)
    intent = (
        await client.post(
            "/api/v1/media/uploads", json={"purpose": "selfie", "content_type": "image/jpeg", "size": 1234}, headers=headers
        )
    ).json()
    complete = await client.post(f"/api/v1/media/uploads/{intent['upload_id']}/complete", headers=headers)
    assert complete.status_code == 422
    assert "not uploaded" in complete.json()["error"]["message"]
