# Architecture

Community Matrimony is a monorepo with a Next.js frontend and a FastAPI auth
service, backed by PostgreSQL and Redis.

```
CommunityMatrimony/
├── apps/web/              Next.js 16 (App Router) frontend — own git repo
├── services/auth-service/ FastAPI auth/RBAC service
├── backend/                legacy scaffold, not the active backend
├── database/, docker/, infra/   currently empty placeholders
└── ARCHITECTURE.md         this file
```

`apps/web` is checked in as its own git repository (not a git submodule in
the strict sense, but tracked the same way — the root repo pins a specific
commit of it). `services/auth-service` is an ordinary directory inside the
root repo.

## Request flow

```
Browser
  │
  ▼
Next.js (apps/web, :3000)
  │  proxy.ts (Next middleware): cookie-based route gating
  │  (cm_has_session / cm_is_admin — UX redirect only, not a security
  │   boundary; every real authorization decision is re-checked server-side)
  │
  ▼  fetch, via lib/api/client.ts
FastAPI auth-service (:8001)
  │  CORS → GZip → route handlers → dependency-injected services/repositories
  │
  ├──▶ PostgreSQL (asyncpg, SQLAlchemy 2.0 async ORM)
  └──▶ Redis (read-through cache for list endpoints, rate limiting, OTP/reset tokens)
```

The frontend never talks to Postgres/Redis directly — all data access goes
through the auth-service's REST API.

## Frontend — `apps/web`

**Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind
CSS v4, Zustand (client state), React Hook Form + Zod (forms/validation),
Vitest + Testing Library (tests).

**Directory structure:**

```
app/                  routes (App Router)
├── admin/            admin console — profiles, masters data, RBAC, CMS,
│                      reports, support tickets, etc. (30+ routes)
├── dashboard/         member-facing dashboard — matches, messages,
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
├── api/                typed API client wrappers per resource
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
framework (React Query etc.) is in use — components fetch directly.

## Backend — `services/auth-service`

**Stack:** FastAPI, SQLAlchemy 2.0 (async, `asyncpg` driver), Alembic
migrations, Redis (`redis.asyncio`), `python-jose` (JWT), `passlib`/`bcrypt`
(password hashing), Pydantic v2 schemas.

**Layering:**

```
api/v1/          FastAPI routers (auth, roles, users) — request/response
                  shaping only, no business logic
services/         business logic (AuthService, RBACService, UserService,
                  TokenService, OTPService, notification_client)
repositories/      data access (UserRepository, RoleRepository,
                    TokenRepository, OTPRepository) — the only layer that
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
routes; `app/core/dependencies.py` is the composition root.

**Data model / RBAC:** users have many-to-many roles (`UserRole`), roles have
many-to-many permissions (`RolePermission`). All four relationship hops use
`lazy="selectin"`, so listing users/roles with their permissions is a small,
fixed number of batched queries regardless of row count (no N+1).

**Caching & rate limiting** (Redis-backed, both fail open if Redis is
unreachable so an outage degrades to "uncached"/"unlimited" rather than
breaking the API):
- `GET /users` and `GET /rbac/roles` are read-through cached (30s TTL),
  invalidated on every write that affects those lists.
- Login, OTP-send, and forgot-password are rate-limited per IP+identifier
  (fixed window) to blunt credential-stuffing/spam.

**Cross-cutting middleware:** CORS (configured allowed origins), GZip
(compresses JSON responses above a size threshold).

**Health endpoints:** `/health` (basic), `/healthz` (liveness — process is
up), `/readyz` (readiness — checks DB `SELECT 1` and Redis `PING`).

## Environments

- Frontend dev server: `:3000` (`apps/web`, `npm run dev`)
- Auth service: `:8001` (`services/auth-service`, configured via `.env`)
- Postgres: `auth_service_db` (via `DATABASE_URL`, asyncpg)
- Redis: db index `1` (via `REDIS_URL`), shared for caching + rate limiting

## Known scope notes

- `backend/` at the repo root is an older scaffold and is not part of the
  active request path — `services/auth-service` is the real backend.
- `POST /auth/register-admin` is an intentionally temporary,
  unauthenticated admin-bootstrap endpoint for UI preview, hard-disabled
  in production (`settings.is_production`). It should be removed or
  properly gated before any real deployment.
- The frontend's Content-Security-Policy is currently deployed
  report-only (`Content-Security-Policy-Report-Only`), not enforced.
