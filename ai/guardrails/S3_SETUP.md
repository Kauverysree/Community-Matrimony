# AWS S3 setup for member photos (step by step)

This is the one part only **you** can do: creating the AWS account needs your
phone number, identity check and a payment card. Everything else is already
built into the code. It works in *local mode* until you finish these steps,
then switches to S3 automatically.

Allow about 20 minutes. Do the steps in order.

---

## 1. Create the AWS account (Free plan)

1. Go to <https://aws.amazon.com/free> and click **Create a free account**.
2. Enter your email and an account name (for example `community-matrimony`), then verify the email.
3. When asked to choose a plan, pick **Free plan**.
   - Since July 2025 new accounts get **credits** (about $100 at sign-up, and up to $100 more for trying services), valid for **6 months**. There is no longer a 12-month free S3 allowance.
   - On the Free plan you're **never charged** while credits last. Before the 6 months end, AWS asks you to upgrade to the Paid plan, or the account is closed. Your photo storage costs only a few rupees a month (see *Costs* below).
4. Add your phone number and card (card verification only), choose the **Basic support – free** plan, and finish.
5. **Secure the root user:** top-right menu → *Security credentials* → **Assign MFA device** → authenticator app (Google Authenticator / Microsoft Authenticator).

## 2. Set a spending alert straight away

1. In the search bar open **Billing and Cost Management → Budgets → Create budget**.
2. Choose **Use a template → Zero spend budget** (or a *Monthly cost budget* of **$1**).
3. Enter your email and click **Create budget**. You'll get an email if anything ever starts costing money.

## 3. Create the private bucket

1. Open **S3** → **Create bucket**.
2. **AWS Region:** `Asia Pacific (Mumbai) ap-south-1`. This is closest to your users; if you use another region, change `AWS_REGION` in step 7.
3. **Bucket name:** a globally unique, lowercase name, for example `cm-media-kauveri-prod`.
4. **Object Ownership:** *ACLs disabled (recommended)*.
5. **Block Public Access:** keep **Block *all* public access** ✅ ticked. The app never makes photos public; it serves them through short-lived signed links.
6. **Bucket Versioning:** Disable.
7. **Default encryption:** *Server-side encryption with Amazon S3 managed keys (SSE-S3)*.
8. Click **Create bucket**.

## 4. Allow the web app to upload (CORS)

Photos go **straight from the browser to S3**, so the bucket must allow your web app's origin.

Bucket → **Permissions** tab → **Cross-origin resource sharing (CORS)** → **Edit**, then paste:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://YOUR-PRODUCTION-DOMAIN"],
    "AllowedMethods": ["POST", "GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Replace `https://YOUR-PRODUCTION-DOMAIN` with your real site when you have one (or delete that entry for now). If you test from another device on your network (e.g. `http://192.168.1.2:3000`), add that origin too.

## 5. Auto-clean abandoned uploads (Lifecycle rules)

Uploads first land under a `tmp/` staging key and are deleted as soon as they're processed. These rules clean up anything left behind (for example when someone closes the tab mid-upload).

Bucket → **Management** → **Create lifecycle rule**:

**Rule 1: `expire-staging-uploads`**
- Scope: *Limit the scope using filters* → Prefix `tmp/`
- Actions: ✅ *Expire current versions of objects* → **1** day

**Rule 2: `abort-incomplete-multipart`**
- Scope: *Apply to all objects in the bucket* (tick the acknowledgement)
- Actions: ✅ *Delete expired object delete markers or incomplete multipart uploads* → *Delete incomplete multipart uploads* → **1** day

## 6. Create an app-only access key (least privilege)

Never put your root keys in the app. Create a user that can only touch this one bucket.

1. Open **IAM → Users → Create user**. Name: `cm-media-uploader`. **Don't** give console access. Click Next.
2. Choose **Attach policies directly** → Next → **Create user** (no policies yet).
3. Open the new user → **Permissions** → **Add permissions → Create inline policy** → **JSON**, paste (replace the bucket name in **both** places):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "MediaObjects",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::cm-media-kauveri-prod/*"
    },
    {
      "Sid": "MediaBucket",
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket",
        "s3:GetBucketLocation",
        "s3:GetBucketCORS",
        "s3:GetLifecycleConfiguration",
        "s3:GetBucketPublicAccessBlock",
        "s3:GetEncryptionConfiguration"
      ],
      "Resource": "arn:aws:s3:::cm-media-kauveri-prod"
    }
  ]
}
```

   Name it `cm-media-bucket-access` → **Create policy**.
4. User → **Security credentials** → **Create access key** → use case **Application running outside AWS** → Next → **Create access key**.
5. Copy the **Access key ID** and **Secret access key** now (the secret is shown only once). Keep them private: never commit them or paste them in chat.

## 7. Put the keys in the app

Open `backend\.env` and fill in (one file for every module, so the auth module's photos and
the horoscope module's template logo both use the bucket):

```ini
STORAGE_BACKEND=auto
AWS_REGION=ap-south-1
AWS_S3_BUCKET=cm-media-kauveri-prod
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
```

On Render, set the same values in `community-matrimony-api` -> Environment (the free plan has no
persistent disk, so without S3 uploaded media is lost on every restart).

> `.env` files are git-ignored. Don't copy real keys into `.env.example`.

## 8. Install, migrate, check, restart

Migrations run automatically when the backend starts (`RUN_MIGRATIONS=true`). In a terminal
(inside `D:\Workspace\CommunityMatrimony`):

```bat
backend\.venv\Scripts\pip install -r backend\requirements.txt
backend\.venv\Scripts\python scripts\s3_check.py
```

Every line should say **PASS**. If one fails, the message tells you which step above to revisit.

Then move the photos that were uploaded before S3 (local `uploads\` folder):

```bat
backend\.venv\Scripts\python scripts\migrate_media_to_s3.py --dry-run
backend\.venv\Scripts\python scripts\migrate_media_to_s3.py
```

It's safe to run again: files that were already moved are skipped. Add `--delete-local` once you've confirmed the photos show up in the app.

> Note (2026-11-29): `scripts/s3_check.py` and `scripts/migrate_media_to_s3.py` still load their
> settings from the old `services/auth-service` folder. Until they are updated for `backend/`, they
> will not find `backend/.env`.

Finally restart the backend (close its window and run `start_all.bat` again). The backend window logs:

```
media storage backend: s3 (bucket=cm-media-kauveri-prod region=ap-south-1)
```

If you re-uploaded the horoscope template logo before S3 was set up, upload it once more on **Admin → Horoscope Template** so it moves into the bucket.

---

## How it works (for reference)

```
Browser ──(1) POST /auth/api/v1/media/uploads ────────▶ auth module
        ◀── presigned POST form (tmp/uploads/<id>) ────
        ──(2) multipart POST, HD-compressed photo ────▶ S3 (private)
        ──(3) POST /auth/api/v1/media/uploads/<id>/complete ▶ auth module
                 ├─ downloads tmp object, validates with Pillow
                 ├─ fixes orientation, strips EXIF/GPS, converts to sRGB
                 ├─ writes sm (320px) / md (1080px) / lg (2560px) WebP
                 └─ deletes tmp object, saves media:// ref on the profile
<img src="<PUBLIC_API_URL>/auth/api/v1/media/v/<signed-token>/md"> ──▶ auth module ──302──▶ presigned S3 GET
```

- The browser compresses photos to a **2560px WebP** at high quality (usually 0.3–1.5 MB instead of 5–12 MB), so uploads are fast and still **HD**.
- Cards load the **320px** version, profile pages the **1080px** one, and tapping a photo opens the **2560px HD** version with zoom.
- Nothing in the bucket is public. Every photo link is signed, expires after a few hours, and is re-issued on every page load.

## Costs (rough, Mumbai region)

| What | Typical size | Cost |
|---|---|---|
| One photo (sm + md + lg) | ~0.4–0.8 MB | — |
| 10,000 photos | ~6 GB | about **$0.15 / month** storage |
| 100,000 photo views | 100k GET requests | about **$0.04** |
| Data transfer out | first 100 GB / month | free (AWS always-free allowance) |

On the Free plan all of this comes out of your credits, so you pay nothing.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Upload fails with a CORS error in the browser console | Step 4: add the exact origin you're browsing from (`http://localhost:3000`, LAN IP, or domain). |
| `s3_check` says *AccessDenied* on PUT/GET | Step 6 policy: the bucket name must match in both `Resource` lines. |
| `s3_check` says *bucket region mismatch* | Set `AWS_REGION` to the bucket's region. |
| Backend window says `media storage backend: local` | `backend/.env` is missing `AWS_S3_BUCKET` or the keys, or the backend wasn't restarted. |
| Photos show "Photo unavailable" after the page was open all day | Signed links expire (12 h by default, `MEDIA_URL_TTL_HOURS`); refresh the page. |
| Want to test S3 without AWS | Run MinIO locally and set `AWS_S3_ENDPOINT_URL=http://localhost:9000`. |
