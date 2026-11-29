# Architecture

Community Matrimony is a monorepo with a Next.js frontend and one FastAPI
backend process that hosts 19 modules, backed by one PostgreSQL database (a
schema per module) and Redis, with member media in a private AWS S3 bucket and
Cloudflare (Free plan) in front of everything in production.

This document describes what runs today. The ordered documentation set starts at
[ai/guardrails/README.md](ai/guardrails/README.md); agent rules are in [AGENTS.md](AGENTS.md).

```
CommunityMatrimony/
├── apps/web/              Next.js 16 (App Router) frontend
├── backend/               the one FastAPI backend (see "Backend" below)
│   ├── app/main.py        the single FastAPI app; mounts every module
│   ├── app/core/          platform.py (shared runtime), migrations.py
│   ├── app/modules/<m>/   one package per module (the former services)
│   ├── migrations/<m>/    each module's Alembic scripts
│   ├── tests/<m>/         backend tests (auth, chat)
│   └── alembic.ini, requirements*.txt, .env.example, Dockerfile, pytest.ini
├── scripts/               smoke tests, E2E test, S3 check, media migration
├── docker/                docker-compose.yml (Postgres, Redis, backend)
├── ai/guardrails/         all project documentation (start at README.md there)
├── knowledge_base/        functional specs (FRS, SRS)
├── prompts/               prompt files for coding agents (point into ai/guardrails/)
├── docs/                  screenshots from test runs
├── render.yaml            Render Blueprint (free plan, see ai/guardrails/08_DEPLOYMENT.md)
├── start_all.bat          starts the backend and the web app locally
├── README.md, AGENTS.md   entry point and agent rules
└── ARCHITECTURE.md        this file
```

`apps/web` and `backend/` are ordinary folders in one repository, like the
PMS project. `apps/web` was a separate repository until 2026-11-29 and was
merged in with its full history.

The backend used to be 19 separate services under `services/<name>-service/`,
each with its own port (8001-8019) and its own database. They were merged into
one process on 2026-11-29. Each module's code under `backend/app/modules/<module>/`
is the old `services/<name>-service/app/` package, unchanged apart from imports.
[ai/guardrails/MICROSERVICES_ARCHITECTURE.md](ai/guardrails/MICROSERVICES_ARCHITECTURE.md) describes the
former layout and is kept for history.

## Modules

Every module is a complete FastAPI app mounted under its own URL prefix
(package name with underscores turned into hyphens) and keeps its tables in its
own PostgreSQL schema (named after the package). The list below is also the
startup order (`MODULES` in `backend/app/core/platform.py`).

| Prefix | Package / schema | Role |
|---|---|---|
| `/auth` | `auth` | Auth, RBAC, **profiles (single source of truth)**, discovery/search, media pipeline |
| `/master-data` | `master_data` | Master data |
| `/bride` | `bride` | One-time mirror of bride profiles; not read by the app |
| `/groom` | `groom` | One-time mirror of groom profiles; not read by the app |
| `/approval` | `approval` | Member interests and approvals (proxied by the auth module) |
| `/community-admin` | `community_admin` | Community admins |
| `/revenue` | `revenue` | Membership plans, checkout, payments |
| `/horoscope` | `horoscope` | Horoscope templates and preview |
| `/notifications` | `notifications` | Notifications and web push |
| `/chat` | `chat` | 1-to-1 messaging (REST + WebSocket) |
| `/documents` | `documents` | Documents |
| `/success` | `success` | Success stories |
| `/reports` | `reports` | Reports |
| `/cms` | `cms` | CMS pages |
| `/ads` | `ads` | Advertisements |
| `/settings` | `settings` | Settings |
| `/roles-permissions` | `roles_permissions` | Roles and permissions |
| `/audit-logs` | `audit_logs` | Audit logs |
| `/support-ticket` | `support_ticket` | Support tickets |

URLs follow one pattern, for example locally:

- REST: `http://localhost:8000/auth/api/v1/...`, `http://localhost:8000/chat/api/v1/...`
- Chat WebSocket: `ws://localhost:8000/chat/ws/chat/<conversation_id>`
- Per-module API docs: `/<prefix>/docs`; per-module sqladmin console: `/<prefix>/admin`
- Backend health: `GET /health`; auth readiness: `/auth/readyz`

The browser calls five modules directly: auth, horoscope, notifications,
revenue and chat. Modules validate the access token locally with the shared
`JWT_SECRET_KEY`.

**One database, a schema per module.** There is one PostgreSQL database (local
name `community_matrimony`). Each module's engine sets `search_path` to its own
schema, so module code, raw SQL and Alembic migrations are unchanged and table
names never collide. The auth module's `profiles` table is `auth.profiles`.

**Module-to-module calls** still go over HTTP, now through the same process at
`INTERNAL_API_URL + "/<prefix>"` (default `http://127.0.0.1:8000`). The old
`*_SERVICE_URL` and per-service `*_DATABASE_URL` settings are gone.

**Startup sequence** (`backend/app/main.py`):

1. Create every module schema (`CREATE SCHEMA IF NOT EXISTS`).
2. If `RUN_MIGRATIONS=true` (default), run each module's `alembic upgrade head`
   (`backend/app/core/migrations.py`).
3. Run each module's own lifespan (create_all, seeding) in `MODULES` order.
   auth goes first because it seeds roles and permissions.

Each module's sqladmin console registers routes with the same names; the
`IsolatedMount` wrapper in `backend/app/main.py` keeps each console's
generated URLs inside its own prefix.

The sections below go into detail on the frontend, on the auth module (the
largest module, and the pattern the others follow) and on media.

## Request flow

```
Browser
  │
  ▼
Cloudflare (production only: DNS, SSL, WAF, DDoS, CDN - see "Edge" below)
  │
  ▼
Next.js (apps/web, :3000)
  │  proxy.ts (Next middleware): cookie-based route gating
  │  (cm_has_session / cm_is_admin - UX redirect only, not a security
  │   boundary; every real authorization decision is re-checked server-side)
  │
  ▼  fetch, via lib/api/client.ts, to NEXT_PUBLIC_API_URL + "/<prefix>"
FastAPI backend (:8000), e.g. /auth/api/v1/...
  │  CORS → GZip → route handlers → dependency-injected services/repositories
  │
  ├──▶ PostgreSQL (asyncpg, SQLAlchemy 2.0 async ORM; search_path = module schema)
  └──▶ Redis (read-through cache for list endpoints, rate limiting, OTP/reset tokens, chat presence)
```

The frontend never talks to Postgres/Redis directly - all data access goes
through the backend's REST API.

## Frontend - `apps/web`

**Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind
CSS v4, Zustand (client state), React Hook Form + Zod (forms/validation),
Vitest + Testing Library (tests).

**Backend URL:** one env var, `NEXT_PUBLIC_API_URL` (the backend origin,
default `http://localhost:8000`). Every module URL, including the chat
WebSocket, is derived from it in `lib/api/endpoints.ts`. The CSP in
`next.config.ts` allows that one origin and its ws/wss twin.

**Directory structure:**

```
app/                  routes (App Router)
├── admin/            admin console - profiles, masters data, RBAC, CMS,
│                      reports, support tickets, etc. (30+ routes)
├── dashboard/         member-facing dashboard - matches, messages,
│                      membership, profile, search, etc. (18 routes)
├── login/, register/, forgot-password/, bootstrap-admin/
├── globals.css        Tailwind entry point + design tokens + shared utilities
└── providers.tsx, layout.tsx, error.tsx, loading.tsx  root boundaries

components/
├── admin/             admin-only UI (charts, compatibility, horoscope,
│                       masters editors, profile wizard, uploads)
├── auth/               login/register forms, route guards
├── dashboard/           member dashboard widgets (+ shared/)
├── decor/               decorative motifs (wedding theme, backdrops)
├── layout/               headers, sidebars, nav
└── ui/                   generic primitives (button, card, dialog, input, ...)

lib/
├── api/                typed API client wrappers per resource, endpoints.ts
├── admin/                admin-only data helpers (bulk upload, exports, mock data)
├── stores/               Zustand stores (auth, theme, language, UI, admin UI)
└── validators/            Zod schemas

proxy.ts                Next.js middleware (route gating, see above)
```

**Styling convention:** Tailwind utility classes directly in JSX is the
default. Reusable text/element treatments repeated across many files live as
`@layer utilities` classes in `app/globals.css` (`.text-muted`,
`.heading-section`, `.glass-card`, `.shadow-luxe`, etc.). CSS Modules
(`*.module.css` with `@apply` + `@reference "../globals.css"`) are used where
a page's markup benefits from named, semantic classes rather than long
inline utility lists (currently `app/login/login.module.css`). All colors
route through CSS custom properties defined once in `globals.css` (brand/
wedding palette, `--admin-*` palette, dark-mode overrides via `.dark`) rather
than hard-coded values, so theme changes have one source of truth.

**State/data:** Zustand for cross-component client state (auth session,
theme, language, admin UI); React Hook Form + Zod for form state/validation;
plain `fetch`-based API clients in `lib/api/`. No server-side data-fetching
framework (React Query etc.) is in use - components fetch directly.

## Backend - `backend/app/modules/auth`

**Stack:** FastAPI, SQLAlchemy 2.0 (async, `asyncpg` driver), Alembic
migrations, Redis (`redis.asyncio`), `python-jose` (JWT), `passlib`/`bcrypt`
(password hashing), Pydantic v2 schemas.

**Layering:**

```
api/v1/          FastAPI routers (auth, roles, users) - request/response
                  shaping only, no business logic
services/         business logic (AuthService, RBACService, UserService,
                  TokenService, OTPService, notification_client)
repositories/      data access (UserRepository, RoleRepository,
                    TokenRepository, OTPRepository) - the only layer that
                    talks to the SQLAlchemy session directly
models/             SQLAlchemy ORM models (User, Role, Permission,
                    UserRole, RolePermission, RefreshToken, OTP,
                    PasswordReset)
schemas/            Pydantic request/response models
core/               config, security (JWT/hashing), dependencies (DI
                    wiring), exceptions, logging, redis client, cache.py
                    (read-through cache), rate_limit.py (fixed-window
                    limiter)
db/                 engine/session setup, declarative base, seed data
```

Dependency injection (FastAPI `Depends`) wires repositories → services →
routes; `app/modules/auth/core/dependencies.py` is the composition root.

**Data model / RBAC:** users have many-to-many roles (`UserRole`), roles have
many-to-many permissions (`RolePermission`). All four relationship hops use
`lazy="selectin"`, so listing users/roles with their permissions is a small,
fixed number of batched queries regardless of row count (no N+1).

**Seeding:** demo logins (superadmin/admin/bride/groom, password = username)
are created only when `ENVIRONMENT` is development/local/test or
`SEED_DEMO_USERS=true`. When `BOOTSTRAP_ADMIN_EMAIL` and
`BOOTSTRAP_ADMIN_PASSWORD` are both set, that super admin is created (or its
password re-synced) on every start.

**Caching & rate limiting** (Redis-backed, both fail open if Redis is
unreachable so an outage degrades to "uncached"/"unlimited" rather than
breaking the API):
- `GET /users` and `GET /rbac/roles` are read-through cached (30s TTL),
  invalidated on every write that affects those lists.
- Login, OTP-send, and forgot-password are rate-limited per IP+identifier
  (fixed window) to blunt credential-stuffing/spam.

**Cross-cutting middleware:** CORS (configured allowed origins), GZip
(compresses JSON responses above a size threshold).

**Health endpoints:** `/health` on the backend (lists the mounted modules);
the auth module also has `/auth/health` (basic), `/auth/healthz` (liveness -
process is up), `/auth/readyz` (readiness - checks DB `SELECT 1` and Redis `PING`).

## Media (photos, selfies, horoscopes) - private S3

All member media is owned by the **auth module** (`app/modules/auth/media/`) and
stored in a private AWS S3 bucket (local folder fallback in dev). Setup:
`ai/guardrails/S3_SETUP.md`. Paths below are relative to `/auth`.

```
Browser (lib/media/compress.ts: EXIF-aware resize to 2560px WebP, q≈0.9)
  │ 1. POST /api/v1/media/uploads {purpose, content_type, size}
  │      → media_assets row (status=uploading) + presigned POST for tmp/uploads/<id>
  │ 2. multipart POST ───────────────────────────────▶ S3 (private bucket)
  │ 3. POST /api/v1/media/uploads/<id>/complete
  ▼
auth module MediaService.finalize
  ├─ Pillow decode (rejects non-images / bombs), exif_transpose, strip EXIF/GPS, sRGB
  ├─ media/<type>/<profile_id>/<purpose>/<asset_id>/{sm,md,lg}.webp  (320/1080/2560px, never upscaled)
  ├─ delete tmp object, media_assets → ready (dims, sha256, per-variant bytes)
  └─ attach: selfie → Profile.selfie_url (review reset) | gallery_photo → ProfilePhoto
             | profile_picture → Profile.profile_picture_url | horoscope → Profile.horoscope_pdf_url
```

- **Stored value** is a `media://image/<prefix>` (or `media://file/<key>` for PDFs)
  ref, never a URL. Every response schema passes media fields through
  `normalize_media_url()` → a signed **gateway URL**
  `<PUBLIC_API_URL>/auth/api/v1/media/v/<token>/<sm|md|lg>`; the token signs the
  ref + expiry (12h, rounded to the hour for browser caching), not the size, so
  the frontend swaps sizes (`lib/media/url.ts`). The gateway 302s to a 1h
  presigned S3 GET.
- **Frontend:** `components/media/SmartImage.tsx` (srcSet + HD lightbox with
  zoom/pan/pinch), `components/media/VerificationPhotoCapture.tsx`
  (camera/gallery → HD compress → direct upload with progress),
  `lib/api/media.ts` (intent → S3 → complete, one retry).
- **Legacy** `/uploads/...` URLs (pre-S3 local files) still resolve and are
  moved by `scripts/migrate_media_to_s3.py` (idempotent, `--dry-run`).
  The old base64 JSON endpoints (`/profiles/me/selfie`, `/me/photos`,
  `/me/horoscope`, profile-create `selfie_base64`) still work and store
  through the same pipeline.
- **Review:** `/admin/photo-approval` covers verification selfies and gallery
  photos (HD zoom, reject reason → member push notification).
- The horoscope module stores the template logo under `media/branding/` in the
  same bucket, exposed via its stable `/horoscope/media/branding/<file>` redirect.
- Checks: `scripts/s3_check.py` (credentials, privacy, CORS, lifecycle, round-trip).

## Edge - Cloudflare (production)

In production every request passes through Cloudflare (Free plan) before it
reaches the origin. Full detail and the go-live checklist are in
[ai/guardrails/06_CLOUDFLARE.md](ai/guardrails/06_CLOUDFLARE.md). What it means for the code:

- The client IP comes from `CF-Connecting-IP` through one shared helper, not
  from the socket.
- The browser reaches every module through one API hostname on port 443; the
  single backend serves each module by path, so no path-routing proxy is
  needed ([ai/guardrails/08_DEPLOYMENT.md](ai/guardrails/08_DEPLOYMENT.md)).
- Per-user API responses are never publicly cacheable; only static assets
  are cached at the edge.
- No request runs longer than about 100 seconds; long work is a background job.
- Chat WebSockets send a heartbeat and reconnect automatically.
- Member media bypasses Cloudflare: the browser talks to S3 directly.

## Environments

- Frontend dev server: `:3000` (`apps/web`, `npm run dev`, `NEXT_PUBLIC_API_URL`)
- Backend: `:8000` (`backend/`, configured via `backend/.env`), every module by prefix
- Postgres: one database `community_matrimony` (via `DATABASE_URL`), a schema per module
- Redis: db index `1` (via `REDIS_URL`), shared by auth (caching, rate limiting) and chat
- Both are started together by `start_all.bat`
- Staging (Render free plan, `render.yaml`) and production settings:
  [ai/guardrails/07_ENVIRONMENTS_AND_CONFIG.md](ai/guardrails/07_ENVIRONMENTS_AND_CONFIG.md)

## Known scope notes

- `ai/guardrails/MICROSERVICES_ARCHITECTURE.md` describes the former
  microservice layout (and a long-term 30-service blueprint), not what runs today.
- The bride and groom modules receive a one-time copy of each profile
  and are not read afterwards; the auth module's `profiles` table
  (`auth.profiles`) is the source of truth ([ai/guardrails/REVIEW_AND_PLAN.md](ai/guardrails/REVIEW_AND_PLAN.md)).
- `POST /auth/register-admin` is an intentionally temporary,
  unauthenticated admin-bootstrap endpoint for UI preview, hard-disabled
  in production (`settings.is_production`). It should be removed or
  properly gated before any real deployment.
- The frontend's Content-Security-Policy is currently deployed
  report-only (`Content-Security-Policy-Report-Only`), not enforced.
