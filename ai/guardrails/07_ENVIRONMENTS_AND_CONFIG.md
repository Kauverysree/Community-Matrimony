# 07 — Environments and configuration

Stage: Ship · Previous: [06_CLOUDFLARE.md](06_CLOUDFLARE.md) · Next: [08_DEPLOYMENT.md](08_DEPLOYMENT.md)

The same code runs in every environment. Only configuration changes.

## Environments

| | Development | Staging | Production |
|---|---|---|---|
| Purpose | Build and test on a PC | Final check before release | Real members |
| URL | `http://localhost:3000` | `community-matrimony-web.onrender.com` (Render free plan) | `app.<domain>` behind Cloudflare |
| Data | Seed data | Seed data, no real members | Real data |
| Media | Local `media/` folder or a dev bucket | Separate staging bucket | Production bucket |
| Payments | Razorpay test keys | Razorpay test keys | Razorpay live keys |
| Demo logins and seed users | Allowed | Off | Off |
| API docs (`/docs`) | On | On, restricted | Off or restricted |

Staging is the Render free-plan deployment defined by `render.yaml` (see "Render environment"
below and [08_DEPLOYMENT.md](08_DEPLOYMENT.md)). Demo logins are off there unless
`SEED_DEMO_USERS=true`.

## Where configuration lives

| File | For | In git? |
|---|---|---|
| `backend/.env.example` | Documented list of every backend variable (all modules) | Yes |
| `backend/.env` | Real backend values for development | No |
| `apps/web/.env.example` | Documented list of frontend variables | Yes |
| `apps/web/.env.local` | Real frontend values for development | No |
| `render.yaml` | Render staging values and which secrets Render generates or prompts for | Yes (no secret values) |

Rule: a new variable is added to the matching `.env.example`, with a comment, in the same change that uses it.

## Frontend variables (`apps/web`)

`NEXT_PUBLIC_*` values are built into the browser bundle. They are public, so they never hold secrets,
and a change needs a rebuild (on Render, a redeploy of the web service).

| Variable | Development | Production |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | `https://api.<domain>` (Render staging: `https://community-matrimony-api.onrender.com`) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | matches `VAPID_PUBLIC_KEY` in the backend | matches `VAPID_PUBLIC_KEY` in the backend |
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` | `false` (true only for a throwaway demo) | `false` |
| `NEXT_PUBLIC_MEDIA_BUCKET_ORIGIN` | unset | exact production bucket origin |

`NEXT_PUBLIC_API_URL` is the backend origin only. Every module URL (for example
`<origin>/auth/api/v1`, `<origin>/chat/api/v1` and the `ws`/`wss` chat socket) is derived from it in
`apps/web/lib/api/endpoints.ts`. It replaces the removed `NEXT_PUBLIC_AUTH_API_URL`,
`NEXT_PUBLIC_REVENUE_API_URL`, `NEXT_PUBLIC_HOROSCOPE_API_URL`, `NEXT_PUBLIC_CHAT_API_URL`,
`NEXT_PUBLIC_CHAT_WS_URL` and `NEXT_PUBLIC_NOTIFICATIONS_API_URL`.

## Backend variables (`backend/.env.example`)

One file covers every module.

| Group | Variables | Production rule |
|---|---|---|
| Service | `ENVIRONMENT`, `DEBUG`, `LOG_LEVEL` | `ENVIRONMENT=production`, `DEBUG=false` |
| Database | `DATABASE_URL` (one database, a schema per module; `postgres://` and `postgresql://` accepted), `DB_POOL_SIZE` (default 2), `DB_MAX_OVERFLOW` (default 3), `RUN_MIGRATIONS` (default true) | Strong password, database not reachable from the internet; pool sizes fit the database's connection limit (19 module pools) |
| Module URLs | `INTERNAL_API_URL` (how modules call each other, default `http://127.0.0.1:8000`) | This same process, not the public hostname |
| Public URL | `PUBLIC_API_URL` (links handed to browsers, e.g. `<PUBLIC_API_URL>/auth/api/v1/media/...`); optional overrides `AUTH_PUBLIC_BASE_URL`, `HOROSCOPE_PUBLIC_BASE_URL` (default `PUBLIC_API_URL` + prefix) | `https://api.<domain>` |
| Cache | `REDIS_URL` (shared by auth and chat) | Password-protected, internal only |
| Tokens | `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `INTERNAL_SERVICE_TOKEN` | New random secrets |
| OTP and reset | `OTP_LENGTH`, `OTP_EXPIRE_MINUTES`, `OTP_MAX_ATTEMPTS`, `PASSWORD_RESET_TOKEN_EXPIRE_MINUTES` | As designed |
| Seeding | `SEED_DEMO_USERS` (default false), `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, `DEMO_ACCOUNTS_PASSWORD` | `SEED_DEMO_USERS=false`; bootstrap admin with a strong password |
| CORS | `CORS_ALLOWED_ORIGINS` | Only the production app hostname |
| Web | `WEB_BASE_URL` | The production app hostname |
| Media | `STORAGE_BACKEND`, `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_ENDPOINT_URL`, `MEDIA_LOCAL_DIR`, `UPLOAD_DIR`, `S3_PRESIGN_UPLOAD_TTL`, `S3_PRESIGN_GET_TTL`, `MEDIA_URL_TTL_HOURS`, `MAX_UPLOAD_MB`, `MAX_DOCUMENT_MB` | S3 backend, production bucket and keys |
| Push, email, SMS | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_CLAIM_EMAIL`, `SMTP_*`, `SMS_*` | Real keys and providers |
| Payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_MODE` | Live keys (production refuses to start without them) |
| Chat | `MESSAGE_MAX_LENGTH`, `MESSAGE_PAGE_SIZE_DEFAULT`, `MESSAGE_PAGE_SIZE_MAX`, `PRESENCE_TTL_SECONDS`, `TYPING_TTL_SECONDS` | As designed |

Demo logins (superadmin/admin/bride/groom, password = username) are created only when
`ENVIRONMENT` is development/local/test or `SEED_DEMO_USERS=true`. When `BOOTSTRAP_ADMIN_EMAIL` and
`BOOTSTRAP_ADMIN_PASSWORD` are both set, that super admin is created (or its password re-synced) on
every start.
Outside development, `DEMO_ACCOUNTS_PASSWORD` creates (or re-syncs) one login per user type -
`admin`, `communityadmin` (scoped to Iyer, Thanjavur), `bride` and `groom` - all with that password.
Development also gets `communityadmin` (password = username).

Removed with the move to one backend: the per-service `.env` files, auth's `PUBLIC_BASE_URL` (now the
optional `AUTH_PUBLIC_BASE_URL`), every `*_SERVICE_URL` (for example `BRIDE_SERVICE_URL`,
`APPROVAL_SERVICE_URL`) and every per-service `*_DATABASE_URL`.

## Values that must match

With one backend `.env`, `JWT_SECRET_KEY`, `INTERNAL_SERVICE_TOKEN` and the AWS media settings are
shared by every module automatically. What still has to agree:

| Value | Where |
|---|---|
| VAPID public key | `VAPID_PUBLIC_KEY` (backend) and `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (web app) |
| Backend origin | `PUBLIC_API_URL` (backend) and `NEXT_PUBLIC_API_URL` (web app) |
| App origin | `CORS_ALLOWED_ORIGINS` and `WEB_BASE_URL` (backend) and the web app's real address |

## Render environment (staging, free plan)

`render.yaml` sets the staging values for `community-matrimony-api`:

| Variable | Value |
|---|---|
| `ENVIRONMENT` | `staging` (the free plan sleeps and has no disk, and production refuses to start without live Razorpay keys) |
| `DATABASE_URL` / `REDIS_URL` | from `community-matrimony-db` / `community-matrimony-redis` |
| `INTERNAL_API_URL` | `http://127.0.0.1:$PORT`, set in the start command |
| `DB_POOL_SIZE` / `DB_MAX_OVERFLOW` | `1` / `2` |
| `PUBLIC_API_URL` | `https://community-matrimony-api.onrender.com` |
| `CORS_ALLOWED_ORIGINS`, `WEB_BASE_URL` | `https://community-matrimony-web.onrender.com` |
| `JWT_SECRET_KEY`, `INTERNAL_SERVICE_TOKEN`, `BOOTSTRAP_ADMIN_PASSWORD`, `DEMO_ACCOUNTS_PASSWORD` | generated by Render |
| `BOOTSTRAP_ADMIN_EMAIL` | `superadmin` |
| `SEED_DEMO_USERS` | `false` |
| AWS, VAPID and Razorpay keys | `sync: false` - prompted for at creation, may be left empty |

`community-matrimony-web` gets `NEXT_PUBLIC_API_URL=https://community-matrimony-api.onrender.com`. If
Render gives a service a different address, update `PUBLIC_API_URL`, `CORS_ALLOWED_ORIGINS`,
`WEB_BASE_URL` and `NEXT_PUBLIC_API_URL` to match.

## Variables to add (not in the code yet)

| Variable | Purpose | Doc |
|---|---|---|
| `TRUST_CLOUDFLARE_HEADERS` | Trust `CF-Connecting-IP` for the client IP | [06_CLOUDFLARE.md](06_CLOUDFLARE.md) rule 1 |
| `TURNSTILE_SITE_KEY` (frontend, public) and `TURNSTILE_SECRET_KEY` (backend) | Turnstile on the auth forms | [06_CLOUDFLARE.md](06_CLOUDFLARE.md) rule 10 |

## Secrets handling

- Production secrets are created fresh for production. Nothing is copied from a development `.env`.
- Secrets are entered on the server by the project owner. Coding agents do not read or write real `.env` files.
- A record of which secrets exist and where they are used is kept. The values themselves are not written down in the repository.
