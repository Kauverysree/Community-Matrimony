# Refactor & Performance Report

Scope: `apps/web` (Next.js) and `services/auth-service` (FastAPI). No
business logic, API contracts, DB schema, or UI appearance were changed.
Every change below was verified against the existing test suites and a
production build/type-check before being committed. See `ARCHITECTURE.md`
for the system overview this refactor was scoped against.

## Starting point

The codebase was already in better shape than a generic "legacy app"
refactor brief assumes: Tailwind v4 with centralized design tokens, async
SQLAlchemy with `selectin` eager loading (no real N+1), and in-flight Redis
caching/rate-limiting work. So this pass is a **targeted cleanup**, not a
rewrite — see "Audited, left unchanged" below for things that were
deliberately *not* touched because changing them would add risk without a
real benefit.

## Files modified

**Backend** (`services/auth-service`, commit `6ddd2c1`):
- `app/main.py` — added `GZipMiddleware`
- `app/services/rbac_service.py` — added `RBACService.to_user_response()`
- `app/services/auth_service.py` — `AuthService.to_user_response()` now
  delegates to the shared helper instead of duplicating it
- `app/api/v1/users.py` — removed its local duplicate `_to_response()`
- `app/core/dependencies.py` — added `get_client_ip()` helper
- `app/api/v1/auth.py` — three inline IP-extraction sites now use the helper

**Frontend CSS** (`apps/web`, commit `89777a3`):
- `app/globals.css` — added `.text-muted` and `.heading-section` utilities
- 25 files — `text-sm text-zinc-500 dark:text-zinc-400` → `.text-muted`
- 20 files — `text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50` → `.heading-section`

**Frontend performance** (`apps/web`, commit `890613a`):
- `lib/admin/community-bulk-upload.ts` — `xlsx` import made dynamic
- `app/admin/masters/communities/page.tsx` — `useMemo` for filtered list
- `app/admin/community-admins/page.tsx` — `useMemo` for filtered list

**New:** `ARCHITECTURE.md`, `REFACTOR_REPORT.md` (this file)

## CSS files created

No new CSS Module files were created. `app/globals.css` gained two new
`@layer utilities` entries (`.text-muted`, `.heading-section`) consolidating
duplicated Tailwind class strings. The one pre-existing CSS Module
(`app/login/login.module.css`, using `@apply` + `@reference`) was audited
and left as-is — it's a correct example of the CSS-Modules approach, not an
inconsistency to fix.

## Components optimized

- `CommunitiesMasterPage` and `CommunityAdminsPage` — derived filtered
  lists wrapped in `useMemo` so they're not recomputed when unrelated state
  (dialogs, import status) changes.
- `community-bulk-upload.ts` — `xlsx` (~7MB installed, ~424KB production
  chunk) now loads on demand instead of on every visit to
  `/admin/masters/communities`.

## API optimizations performed

- GZip response compression for all JSON responses over the default
  threshold (transparent to clients, negotiated via `Accept-Encoding`).
- Removed two duplicated implementations of the same
  user-role-response-shaping logic (`AuthService.to_user_response`,
  `users.py:_to_response`) down to one (`RBACService.to_user_response`).
- Removed three duplicated inline IP-extraction expressions.
- RBAC N+1 prevention (`lazy="selectin"` across all 4 relationship hops)
  and the Redis read-through cache / rate limiter were already in place in
  the pre-refactor code and were left untouched — they're correct as-is.

## Performance improvements achieved

- **Backend:** JSON responses (e.g. `GET /users`, `GET /rbac/roles`) are now
  gzip-compressed in transit — meaningful for the admin console's list
  views, negligible for small payloads (below the compression threshold,
  left uncompressed by design).
- **Frontend bundle:** `/admin/masters/communities`'s initial JS no longer
  includes the `xlsx` library; it's fetched only when an admin downloads
  the template or uploads a workbook.
- **Frontend runtime:** two admin pages no longer re-filter their full
  dataset on every render triggered by unrelated state changes.

## Bundle size reduction

`xlsx`'s production chunk is ~424KB (`.next/static/chunks/24dgfht9kwxqt.js`
in this build), now split out of `/admin/masters/communities`'s initial
load and fetched lazily. This is the only library-level code-splitting
opportunity found — the rest of the dependency list (`framer-motion`,
`recharts`, UI primitives) is used broadly enough across the app that
splitting it further would trade initial-load size for extra
waterfall requests on nearly every page, which isn't a clear win.

## Estimated page load improvement

No Lighthouse run was performed in this session (would require a running
browser against a live deployment to be meaningful). Based on the concrete
changes made: `/admin/masters/communities`'s initial JS payload drops by
~424KB (pre-compression) for visitors who never touch the bulk-upload
feature, which is the majority of visits to that page. GZip compression on
list endpoints reduces backend response transfer size for larger listings
(effect scales with row count; not measured against production data
volumes).

## Remaining recommendations (not implemented — out of scope for a
zero-behavior-change pass, or lower value than their risk)

- **`orjson`/`ORJSONResponse`** for the auth-service — faster JSON
  serialization, but changes the response encoder; worth a dedicated pass
  with its own verification.
- **DB indexing** — no query patterns were found that need new indexes
  (the `selectin` relationship loading is already efficient), but a
  `EXPLAIN ANALYZE` pass against production data volumes would confirm this
  more rigorously than static code review can.
- **`eslint-plugin-unused-imports`** — would help keep dead imports out
  going forward, but installing a new devDependency changes
  `package-lock.json` non-trivially; left as a suggestion rather than done
  silently in a "no behavior change" pass.
- **Lighthouse audit** — run against a deployed environment (Performance/
  Accessibility/SEO/Best Practices scores) to get real numbers instead of
  the estimate above.
- **`AuthService.register`'s extra `session.refresh()`** in the
  `register_as_admin` path does one redundant round-trip (register() then
  re-assigns a role and refreshes again) — real but small, and
  `register-admin` is already flagged as a temporary/insecure endpoint
  slated for removal, so not worth the refactor risk here.
- **CSP enforcement** — the Content-Security-Policy header is currently
  report-only; moving to enforced mode is a deliberate follow-up (per the
  existing comment in `next.config.ts`), not a performance change.

## Audited, left unchanged (documented reasoning)

- 12 files using inline `style={{}}` — all are genuinely dynamic values
  (computed sizes, randomized decorative positions, prop-driven gradients).
  This is correct React practice; converting them to static CSS wasn't
  possible without losing the dynamism, so nothing was changed.
- `FileUploadField.tsx`'s raw `<img>` — previews a local `blob:` object URL,
  which `next/image`'s optimizer doesn't support; the existing
  eslint-disable was already a deliberate choice.
- `next.config.ts` `images.remotePatterns` — no current `next/image`
  consumer renders the `i.pravatar.cc` URLs referenced in demo data
  (`components/ui/avatar.tsx` intentionally never renders its `src` prop),
  so adding remote-image config would be speculative, unused wiring.
- Per-route `loading.tsx`/`error.tsx` for `login`/`register`/
  `forgot-password`/`bootstrap-admin` — they already inherit the root
  `app/loading.tsx` and `app/error.tsx` via Next.js App Router boundary
  inheritance; page-local copies would just duplicate the same fallback UI.

## Verification performed at every phase

- Backend: `pytest` (10/10 passing throughout), a clean `app.main` import
  with all 27 routes registered.
- Frontend: `tsc --noEmit`, `npm run build` (Turbopack production build,
  all 54 routes generated), `vitest run` (3/3 passing), `npm run lint`
  (zero new warnings/errors — one pre-existing, unrelated warning in
  `lib/api/client.ts` throughout).

## Before vs after (representative)

| Area | Before | After |
|---|---|---|
| `GET /users` / `GET /rbac/roles` response shaping | Duplicated in `AuthService` and `users.py` | One shared `RBACService.to_user_response()` |
| `request.client.host` extraction | Repeated inline 3× in `auth.py` | One `get_client_ip()` helper |
| JSON response transport | Uncompressed | Gzip-compressed above threshold |
| `text-sm text-zinc-500 dark:text-zinc-400` | Repeated verbatim in 25 files | `.text-muted` (1 definition, 25 usages) |
| `text-xl font-semibold tracking-tight …` | Repeated verbatim in 20 files | `.heading-section` (1 definition, 20 usages) |
| `xlsx` on `/admin/masters/communities` | Bundled into every page visit | Loaded on demand (~424KB deferred) |
| `filteredCommunities` / `filtered` (2 admin pages) | Recomputed every render | Recomputed only when inputs change |

All rendered output, API response shapes, and database schema are
byte-for-byte unchanged from before this refactor.
