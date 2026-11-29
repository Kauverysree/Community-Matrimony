# 04 — Testing and QA

Stage: Verify · Previous: [03_CODING_STANDARDS.md](03_CODING_STANDARDS.md) · Next: [05_SECURITY.md](05_SECURITY.md)

A change is verified by running these checks and showing their output.
"It should work" is not a result.

## Checks, in order

| # | Check | Where | Command |
|---|---|---|---|
| 1 | Backend unit tests | `backend` | `.venv\Scripts\python.exe -m pytest` (runs `tests/auth` and `tests/chat`) |
| 2 | API smoke test | repo root, backend running | `backend\.venv\Scripts\python.exe scripts\api_smoke_<module>.py` |
| 3 | Type check | `apps\web` | `npx tsc --noEmit` |
| 4 | Lint | `apps\web` | `npm run lint` |
| 5 | Frontend unit tests | `apps\web` | `npm test` |
| 6 | Production build | `apps\web` | `npm run build` |
| 7 | Browser E2E | repo root, backend and web running | `node scripts\e2e_search_interest.cjs` (one script per feature) |
| 8 | Manual browser check | Chrome | see below |
| 9 | Media check, when media is touched | repo root | `backend\.venv\Scripts\python.exe scripts\s3_check.py` (see the note in [S3_SETUP.md](S3_SETUP.md)) |

## Existing test assets

| File | Covers |
|---|---|
| `scripts/api_smoke_m01.py` | M01 Auth |
| `scripts/api_smoke_m02.py` | M02 Profile |
| `scripts/api_smoke_m03.py` | M03 Dashboard and discovery |
| `scripts/api_smoke_search_interest.py` | Search and Send Interest |
| `scripts/e2e_search_interest.cjs` + `e2e_search_interest_fixtures.py` | Browser E2E for Search and Interest |
| `scripts/dev_browser_accounts.py` | Accounts for browser testing |
| `backend/tests/auth/` | auth module unit tests, including `test_media.py` (S3 mocked with moto) |
| `backend/tests/chat/` | chat module unit tests |

Every new module adds its own `scripts/api_smoke_<module>.py`, and an E2E script when it has UI.
The smoke scripts read `scripts/smoke_config.py`: `CM_API_URL` (default `http://localhost:8000`) and
`CM_DATABASE_URL` (default `postgresql://postgres:postgres@localhost:5432/community_matrimony`). They
connect to the database with `search_path` set to a module schema. Override both to run them against Render.

## Manual browser check

Run for every change that is visible in the UI:

- [ ] Signed in as a bride: the feature works and shows groom data where discovery is involved
- [ ] Signed in as a groom: the feature works and shows bride data
- [ ] Signed in as admin, when the change has an admin side
- [ ] Desktop width and mobile width
- [ ] Browser console has no errors and the network tab has no failed requests
- [ ] Empty state, error state and loading state all look right
- [ ] Page reload keeps the session and the state

Screenshots go in `docs/screenshots/<feature>/`.

## Rules for tests

- Tests use real records created for the test and remove them afterwards. Demo accounts are left as they were found.
- A smoke test covers the success path, validation errors, missing auth, and access to another member's data.
- Known failures that existed before a change are listed in the report as pre-existing, with counts.
  New failures are fixed before the task is called done.
- Regression: after a module is finished, the smoke scripts of earlier modules are run again.

## Known baseline (update when it changes)

- ESLint reports 15 errors and 9 warnings that predate the Search and Interest work; see
  [SEARCH_INTEREST_REPORT.md](SEARCH_INTEREST_REPORT.md).
- 13 auth tests (then in auth-service) were failing before the S3 media work, for reasons unrelated to it
  (login message text, OTP fake signature, register-admin gate, profile-create tests missing `selfie_base64`).

Both must reach zero before go-live; see [09_PRODUCTION_READINESS.md](09_PRODUCTION_READINESS.md).

## Before a release

- [ ] All smoke scripts pass against the staging environment
- [ ] Full manual browser check on staging, through the Cloudflare domain
- [ ] Chat (WebSocket), push notifications, photo upload and payment tested end to end on staging
- [ ] Lighthouse run on the main pages (performance, accessibility, best practices)
