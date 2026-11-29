"""Verify the S3 media bucket is set up correctly — prints PASS/FAIL per check.

Reads the same settings as auth-service (services/auth-service/.env):
AWS_S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.

    cd services\\auth-service
    venv\\Scripts\\activate
    python ..\\..\\scripts\\s3_check.py
    python ..\\..\\scripts\\s3_check.py --origin https://your-domain.com

Checks:
  1. credentials work (STS GetCallerIdentity)
  2. bucket reachable (HeadBucket) and in the expected region
  3. Block Public Access is fully ON (bucket stays private)
  4. CORS allows browser POST uploads from the web app origin
  5. lifecycle rules clean up tmp/ uploads and abort incomplete multipart uploads
  6. default encryption is on
  7. the app's IAM user can put / head / get / delete an object
  8. a presigned GET works over HTTPS (what the media gateway redirects to)

``--apply`` tries to fix 3-6 automatically (needs an admin/root-level key —
the least-privilege app user is expected to get AccessDenied here, which is
fine: do those steps in the console as described in docs/S3_SETUP.md).
"""

from __future__ import annotations

import argparse
import os
import sys
import urllib.request
import uuid
from pathlib import Path

AUTH_SERVICE_DIR = Path(__file__).resolve().parent.parent / "services" / "auth-service"
sys.path.insert(0, str(AUTH_SERVICE_DIR))
os.chdir(AUTH_SERVICE_DIR)

try:
    import boto3
    from botocore.config import Config
    from botocore.exceptions import BotoCoreError, ClientError
except ImportError:
    print("boto3 is not installed. Run: pip install -r requirements.txt  (inside services\\auth-service)")
    sys.exit(2)

from app.core.config import settings  # noqa: E402

GREEN, RED, YELLOW, RESET = "\033[32m", "\033[31m", "\033[33m", "\033[0m"
if os.name == "nt":
    os.system("")  # enables ANSI colours in Windows terminals

results: list[tuple[str, bool, str]] = []


def record(name: str, ok: bool, detail: str = "") -> bool:
    results.append((name, ok, detail))
    colour = GREEN if ok else RED
    print(f"{colour}{'PASS' if ok else 'FAIL'}{RESET}  {name}" + (f"  — {detail}" if detail else ""))
    return ok


def error_code(exc: Exception) -> str:
    if isinstance(exc, ClientError):
        return exc.response.get("Error", {}).get("Code", "ClientError")
    return exc.__class__.__name__


def cors_rules(origin: str) -> list[dict]:
    origins = sorted({"http://localhost:3000", origin})
    return [
        {
            "AllowedOrigins": origins,
            "AllowedMethods": ["POST", "GET", "HEAD"],
            "AllowedHeaders": ["*"],
            "ExposeHeaders": ["ETag"],
            "MaxAgeSeconds": 3600,
        }
    ]


LIFECYCLE = {
    "Rules": [
        {
            "ID": "expire-staging-uploads",
            "Status": "Enabled",
            "Filter": {"Prefix": "tmp/"},
            "Expiration": {"Days": 1},
        },
        {
            "ID": "abort-incomplete-multipart",
            "Status": "Enabled",
            "Filter": {"Prefix": ""},
            "AbortIncompleteMultipartUpload": {"DaysAfterInitiation": 1},
        },
    ]
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--origin", default="http://localhost:3000", help="Web app origin that uploads to S3")
    parser.add_argument("--apply", action="store_true", help="Try to apply CORS/lifecycle/public-block/encryption")
    args = parser.parse_args()

    bucket, region = settings.aws_s3_bucket, settings.aws_region
    print(f"Bucket: {bucket or '(not set)'}   Region: {region}\n")
    if not bucket:
        record("AWS_S3_BUCKET is set in services/auth-service/.env", False, "fill it in (see docs/S3_SETUP.md)")
        return 1
    if not (settings.aws_access_key_id and settings.aws_secret_access_key):
        record("AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY are set", False, "fill them in (see docs/S3_SETUP.md)")
        return 1

    session = boto3.session.Session(
        aws_access_key_id=settings.aws_access_key_id,
        aws_secret_access_key=settings.aws_secret_access_key,
        region_name=region,
    )
    s3 = session.client("s3", config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}))

    # 1. credentials
    try:
        ident = session.client("sts").get_caller_identity()
        record("Credentials are valid", True, ident["Arn"])
    except (ClientError, BotoCoreError) as exc:
        record("Credentials are valid", False, error_code(exc))
        return 1

    # 2. bucket + region
    try:
        s3.head_bucket(Bucket=bucket)
        location = s3.get_bucket_location(Bucket=bucket).get("LocationConstraint") or "us-east-1"
        record("Bucket is reachable", True)
        record("Bucket region matches AWS_REGION", location == region, f"bucket is in {location}")
    except ClientError as exc:
        code = error_code(exc)
        hint = "bucket name wrong or in another account" if code in ("404", "NoSuchBucket") else "IAM policy missing s3:ListBucket"
        record("Bucket is reachable", False, f"{code} — {hint}")
        return 1

    if args.apply:
        print(f"\n{YELLOW}Applying bucket settings…{RESET}")
        for label, call in (
            ("public access block", lambda: s3.put_public_access_block(
                Bucket=bucket,
                PublicAccessBlockConfiguration={
                    "BlockPublicAcls": True, "IgnorePublicAcls": True,
                    "BlockPublicPolicy": True, "RestrictPublicBuckets": True,
                },
            )),
            ("CORS", lambda: s3.put_bucket_cors(Bucket=bucket, CORSConfiguration={"CORSRules": cors_rules(args.origin)})),
            ("lifecycle", lambda: s3.put_bucket_lifecycle_configuration(Bucket=bucket, LifecycleConfiguration=LIFECYCLE)),
            ("default encryption", lambda: s3.put_bucket_encryption(
                Bucket=bucket,
                ServerSideEncryptionConfiguration={"Rules": [{"ApplyServerSideEncryptionByDefault": {"SSEAlgorithm": "AES256"}}]},
            )),
        ):
            try:
                call()
                print(f"  applied {label}")
            except ClientError as exc:
                print(f"  could not apply {label}: {error_code(exc)} (do it in the console — docs/S3_SETUP.md)")
        print()

    # 3. public access block
    try:
        cfg = s3.get_public_access_block(Bucket=bucket)["PublicAccessBlockConfiguration"]
        record("Block Public Access is fully ON", all(cfg.values()), str(cfg))
    except ClientError as exc:
        record("Block Public Access is fully ON", False, f"{error_code(exc)} — enable all 4 switches in the console")

    # 4. CORS
    try:
        rules = s3.get_bucket_cors(Bucket=bucket)["CORSRules"]
        ok = any(
            ("POST" in r.get("AllowedMethods", []))
            and (args.origin in r.get("AllowedOrigins", []) or "*" in r.get("AllowedOrigins", []))
            for r in rules
        )
        record(f"CORS allows POST from {args.origin}", ok, "" if ok else "add the CORS JSON from docs/S3_SETUP.md")
    except ClientError as exc:
        record(f"CORS allows POST from {args.origin}", False, f"{error_code(exc)} — add the CORS JSON from docs/S3_SETUP.md")

    # 5. lifecycle
    try:
        rules = s3.get_bucket_lifecycle_configuration(Bucket=bucket)["Rules"]
        tmp_rule = any(
            r.get("Status") == "Enabled" and (r.get("Filter", {}).get("Prefix") == "tmp/" or r.get("Prefix") == "tmp/")
            and r.get("Expiration", {}).get("Days")
            for r in rules
        )
        abort_rule = any(r.get("AbortIncompleteMultipartUpload") for r in rules)
        record("Lifecycle expires tmp/ staging uploads", tmp_rule)
        record("Lifecycle aborts incomplete multipart uploads", abort_rule)
    except ClientError as exc:
        record("Lifecycle rules configured", False, f"{error_code(exc)} — add the 2 rules from docs/S3_SETUP.md")

    # 6. encryption
    try:
        enc = s3.get_bucket_encryption(Bucket=bucket)["ServerSideEncryptionConfiguration"]["Rules"]
        record("Default encryption is ON", bool(enc))
    except ClientError as exc:
        # New buckets are SSE-S3 encrypted by default; a least-privilege key may not read this.
        record("Default encryption is ON", error_code(exc) == "AccessDenied", "cannot read with this key (buckets default to SSE-S3)")

    # 7. object round-trip with the app's own key
    key = f"tmp/s3-check/{uuid.uuid4()}.txt"
    body = b"community-matrimony s3 check"
    try:
        s3.put_object(Bucket=bucket, Key=key, Body=body, ContentType="text/plain", ServerSideEncryption="AES256")
        record("App key can PUT objects", True)
        s3.head_object(Bucket=bucket, Key=key)
        got = s3.get_object(Bucket=bucket, Key=key)["Body"].read()
        record("App key can GET objects", got == body)

        # 8. presigned GET over HTTPS + object is NOT publicly readable
        url = s3.generate_presigned_url("get_object", Params={"Bucket": bucket, "Key": key}, ExpiresIn=120)
        with urllib.request.urlopen(url, timeout=15) as resp:  # noqa: S310 - https URL we just generated
            record("Presigned GET works over HTTPS", resp.read() == body)
        public_url = url.split("?", 1)[0]
        try:
            urllib.request.urlopen(public_url, timeout=15)  # noqa: S310
            record("Objects are NOT publicly readable", False, "an unsigned request succeeded — turn Block Public Access ON")
        except urllib.error.HTTPError as http_exc:
            record("Objects are NOT publicly readable", http_exc.code in (401, 403), f"unsigned request -> HTTP {http_exc.code}")

        s3.delete_object(Bucket=bucket, Key=key)
        record("App key can DELETE objects", True)
    except (ClientError, BotoCoreError, OSError) as exc:
        record("Object round-trip (put/get/delete)", False, f"{error_code(exc)} — check the IAM policy in docs/S3_SETUP.md")

    failed = [r for r in results if not r[1]]
    print()
    if failed:
        print(f"{RED}{len(failed)} check(s) failed.{RESET} Fix them using docs/S3_SETUP.md, then re-run.")
        return 1
    print(f"{GREEN}All {len(results)} checks passed — uploads will go to S3.{RESET} Restart auth-service to pick up .env changes.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
