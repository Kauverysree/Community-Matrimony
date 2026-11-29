# Community Matrimony — Review findings & module plan (2026-09-19)

## Status updates
- **2026-11-29:** Backend consolidated into one process and one database (schema per module); Render free-plan Blueprint added (render.yaml). Not yet deployed. The former services now live in `backend/app/modules/<module>/` and the auth module's `profiles` table is `auth.profiles`. Findings below that name a service (auth-service, approval-service, ...) or a port refer to the module of the same name; per-service `.env` mismatches (blockers 1-3) no longer apply because there is one `backend/.env`, and blocker 8 now has an env gate (`SEED_DEMO_USERS`).

## Baseline (verified by running)
- All 19 services + web up. `tsc` clean. Vitest 4/4 pass. ESLint: 15 pre-existing errors (13× react-hooks/set-state-in-effect in admin pages/ProfileWizard/messages, 2× require() in stray `apps/web/test_dev_login*.js`).

## Architecture as it actually is
- Frontend talks ONLY to auth-service :8001 for profiles/interests, revenue :8018, horoscope :8006, chat :8019, notifications :8010.
- **Profile source of truth = auth-service `profiles` table** (one wide table, both genders). bride-/groom-service receive a one-time push on create (`profile_sync_client`) and are never read or updated afterwards → they are dead-end mirrors. DECISION: keep auth-service as the single source of truth; do not build features on bride-/groom-service tables; seed brides/grooms into auth-service (`app/db/seed.py`), which also creates their login users.
- Interests live in approval-service (`member_interests`), proxied by auth-service `/api/v1/interests/*` and `POST /profiles/{id}/interest`.

## Production blockers found (fix in Module 01)
1. **JWT secret mismatch**: revenue-service and notifications-service `.env` use a different `JWT_SECRET_KEY` than auth-service → every membership/notification API call is 401; frontend swallows it → "Free plan / no plans / no notifications" look like empty states.
2. **INTERNAL_SERVICE_TOKEN mismatch** chat-service ↔ notifications-service → chat push never delivers.
3. **auth-service `.env` PORT=8021 / PUBLIC_BASE_URL=http://localhost:8021** while it runs on 8001 → selfie/photo URLs point at a dead port.
4. Razorpay keys empty → checkout 502. Needs a test-mode provider (Module 10).
5. `apps/web/.env.local` has `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` → AdminGuard bypass + register-admin bypass live.
6. `POST /auth/register` creates a user but **no profile**; no member self-service profile creation exists → new members get a dead `/dashboard/my-profile` ("No profile linked", Retry can never work).
7. `POST /auth/register-admin` unauthenticated admin minting, gated only by `is_production` (false for dev/staging).
8. Seed users `admin/admin`, `superadmin/superadmin`, `bride/bride`, `groom/groom` created on every startup, no env gate.

## Static/mock business data (to eliminate, by module)
- M03: `lib/demo/dashboard-mock.ts` (MOCK_MATCHES/VISITORS/MESSAGES/NOTIFICATIONS/HOROSCOPE_MOCK) used by DailyRecommendations, NewMatchesGrid, MutualMatchesSection, VisitorsTimeline, RecentlyJoinedSection, HoroscopeWidget, MessagesWidget, NotificationsWidget(tail), QuickNavGrid; `lib/demo/bride-profile.ts` + `fallbackProfile()` in dashboard/page.tsx; DashboardHero hardcoded badges; MembershipWidget hardcoded tiers; InsightsCard hardcoded activity.
- M04: search/page.tsx (SAVED_SEARCHES, RECENTLY_SEARCHED_PROFILES), SearchFiltersPanel inert.
- M05/M06/M07: matches/page.tsx, interests/page.tsx, profile-activity/page.tsx (MY_SHORTLIST etc.), photos-horoscope requests.
- M09: notifications page mock tabs + 3 of 4 stat tiles.
- M11: admin notifications (RECENT_ACTIVITIES + no-op send), cms (PAGES literal), advertisements (ADS literal), success-stories/support-tickets/documents (empty literals, no backend), settings (no-op), ProfileDetailView uses `buildProfileExtras()` fabricated family/docs/payments/timeline; header Approve/Reject/Suspend/Delete are toasts. Dead files: plans-data.ts, payments-data.ts, community-master-data.ts.
- lib/api/profiles.ts imports types from lib/admin/dummy-data.ts.

## Missing backend capability (needed by the modules)
- No opposite-type / partner-preference query (M03/M04). No `/profiles/browse` filters or pagination (M04).
- Interest withdraw endpoint (M06). Shortlist table+API (M07). Profile visitors/recently-active (M03/M05 — needs `last_active_at` + `profile_views`).
- Documents, success stories, support tickets, CMS, ads have modules at `/documents`, `/success`, `/support-ticket`, `/cms`, `/ads` - verify their APIs and wire (M11).
- Email/SMS worker for notifications `status=pending` (M13).

## Security (M14, some pulled forward)
- approval-service `POST /interests` trusts `sender_profile_id/sender_user_id` from body → forge interests as anyone; `GET /interests?profile_id=` and `/status` have no ownership checks; `POST /approvals/{id}/approve|reject` no scope check.
- `/profiles/{id}/browse` and `/profiles/{id}/interest` don't check target `status==approved`, scope, or profile_type; `?search=` matches email/mobile (contact-detail oracle); `?user_ids=` bulk resolve unrestricted.
- `/uploads` static selfies unauthenticated and never deleted.
- Rate limits missing on register/refresh/reset/otp-verify.

## Module plan
M01 Auth → M02 Profile (+self-service create, completion server-side, photo) → Seed 10+10 (auth-service) → M03 Dashboard (opposite-type discovery API + widgets) → M04 Search API (filters+pagination) → M05 Profile detail page (/dashboard/profile/[id]) → M06 Interests (withdraw + security) → M07 Shortlist → M08 Messaging gates + page fixes → M09 Notifications → M10 Membership (test-mode provider, plan seed) → M11 Admin → M12 Reports → M13 External → M14 Security → final build.

## Path to production (added 2026-10-05)

This file stays the module roadmap. The full path from development to production is the
ordered set in [README.md](README.md) (docs index). Rules that apply to every module:
[../../AGENTS.md](../../AGENTS.md), [02_DEVELOPMENT_WORKFLOW.md](02_DEVELOPMENT_WORKFLOW.md),
[03_CODING_STANDARDS.md](03_CODING_STANDARDS.md).

### Applies to every module from now on
- Follow the Cloudflare development rules 1–14 in [06_CLOUDFLARE.md](06_CLOUDFLARE.md) (client IP helper, no hardcoded hosts, `no-store` on per-user responses, 100-second request limit, WebSocket heartbeat, Turnstile-ready auth forms, signed webhooks).
- Walk the endpoint checklist in [05_SECURITY.md](05_SECURITY.md) for each new endpoint.
- Finish with the checks in [04_TESTING_AND_QA.md](04_TESTING_AND_QA.md) and a delivery report.

### M13 External — additions
- Hosting, domain and staging decisions ([08_DEPLOYMENT.md](08_DEPLOYMENT.md)).
- One API hostname for the single backend (every module by path, no path-routing proxy needed); WebSocket upgrade for chat. Staging: Render free plan via `render.yaml`.
- Cloudflare setup: DNS, SSL Full (strict), cache rules, Turnstile keys ([06_CLOUDFLARE.md](06_CLOUDFLARE.md)).
- Production build and process management for the backend; CI pipeline ([08_DEPLOYMENT.md](08_DEPLOYMENT.md)).
- Backups, uptime check and log collection ([10_OPERATIONS_RUNBOOK.md](10_OPERATIONS_RUNBOOK.md)).

### M14 Security — additions
- Shared client-IP helper + `TRUST_CLOUDFLARE_HEADERS`; switch existing rate limiting to it.
- `Cache-Control: no-store` on all authenticated responses.
- Turnstile verification on register, login, OTP request and forgot-password.
- Enforce the Content-Security-Policy, including Cloudflare's challenge origin.
- Origin firewall limited to Cloudflare IP ranges; WAF custom rules and the rate limiting rule.
- Env switch that stops default seed users being created outside development (done: `SEED_DEMO_USERS`, default false; confirm in staging/production).

### Final build → go-live
All eight gates in [09_PRODUCTION_READINESS.md](09_PRODUCTION_READINESS.md) signed off.
