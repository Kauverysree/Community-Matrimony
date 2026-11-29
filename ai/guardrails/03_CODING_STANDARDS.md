# 03 — Coding standards

Stage: Develop · Previous: [02_DEVELOPMENT_WORKFLOW.md](02_DEVELOPMENT_WORKFLOW.md) · Next: [04_TESTING_AND_QA.md](04_TESTING_AND_QA.md)

## Data rules (apply everywhere)

1. No static, mock or hardcoded business data in the frontend. Data flows database → API → UI.
2. New code does not import from `lib/demo/` or `lib/admin/dummy-data.ts`. Existing imports are removed
   module by module (the list is in [REVIEW_AND_PLAN.md](REVIEW_AND_PLAN.md)).
3. Empty states are real: they appear because the API returned nothing, not because a call failed silently.
   API errors are shown as errors.
4. Seed data lives in the database through the seed script (`backend/app/modules/auth/db/seed.py`),
   including the 10 bride and 10 groom profiles and their login users.
5. The auth module's `profiles` table (`auth.profiles`) is the single source of truth for profiles.

## Backend (FastAPI modules in `backend/app/modules/`)

| Topic | Rule |
|---|---|
| Layers | `api/v1` routers → `services` → `repositories` → `models`. Routers hold no business logic; only repositories touch the session. |
| Schemas | Every request and response has a Pydantic v2 schema. No raw dicts across the API boundary. |
| Database | SQLAlchemy 2.0 async. Every schema change is an Alembic migration in `backend/migrations/<module>/`, idempotent and with a downgrade. A module's tables stay in its own schema. |
| Lists | Every list endpoint has filters and pagination in SQL, with a maximum page size. |
| Auth | Identity comes from the JWT, never from ids in the body or query. Ownership and scope are checked in the service layer. |
| Config | All settings come from `core/config.py` reading env variables. No hosts, ports or secrets in code. |
| Client IP | Read through one shared helper (see [06_CLOUDFLARE.md](06_CLOUDFLARE.md) rule 1), never `request.client.host` directly. |
| Responses | Authenticated or per-user responses send `Cache-Control: no-store`. |
| Long work | Anything that can exceed a few seconds (exports, bulk uploads, reports) runs as a background job with a status endpoint. |
| Media | Stored values are `media://` references, never URLs. All uploads go through the auth module media pipeline. |
| Module calls | Calls between modules go over HTTP to `INTERNAL_API_URL + "/<prefix>"`, use the internal service token and a timeout, and fail gracefully. Modules do not read each other's tables. |
| Errors and logs | Use the shared exception types. Never log passwords, tokens, OTPs or full contact details. |

## Frontend (Next.js, `apps/web`)

| Topic | Rule |
|---|---|
| Framework | This Next.js version has breaking changes. Read `apps/web/AGENTS.md` and the bundled docs before writing code. |
| API access | Only through typed wrappers in `lib/api/`. Base URLs come from `NEXT_PUBLIC_*` variables. |
| State | Zustand for shared client state, React Hook Form + Zod for forms. |
| Types | TypeScript strict. No `any` for API data; types match the backend schemas. |
| Images | Member media uses `components/media/SmartImage.tsx` so sizes and the HD view work. |
| Route gating | `proxy.ts` and guards are for UX only. The API enforces access. |
| Demo switches | `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` is `false` everywhere except a throwaway local demo. |
| Lint | No new ESLint errors or warnings. Do not add `eslint-disable` without a written reason. |

## Design

- Premium soft-pink matrimony look. The sign-in screen palette is the reference for the whole app.
- Mockups are matched exactly, not approximated.
- The landing page is the sign-in screen itself, with full-bleed artwork, not a modal.
- Colors come from the CSS custom properties in `app/globals.css`. No hard-coded color values.
- Tailwind utility classes by default; shared treatments live as utilities in `globals.css`.
- Every page works at mobile width and at desktop width.

## Naming and structure

- One feature, one folder. Shared pieces go in `components/ui` or a `shared/` folder, not copied.
- API paths are versioned under `/api/v1/`, plural nouns, lower-case with hyphens.
- Dead files, stray test scripts and unused mock modules are deleted when the last user of them is removed.
