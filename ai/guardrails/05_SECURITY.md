# 05 — Security

Stage: Verify · Previous: [04_TESTING_AND_QA.md](04_TESTING_AND_QA.md) · Next: [06_CLOUDFLARE.md](06_CLOUDFLARE.md)

A matrimony platform holds photos, contact details, horoscopes and payment history.
Security is checked on every endpoint as it is built, not only in M14.

## Layers

| Layer | Protects against | Where |
|---|---|---|
| Cloudflare (production) | DDoS, common web attacks, bots, auth-endpoint floods | [06_CLOUDFLARE.md](06_CLOUDFLARE.md) |
| Origin server | Direct access that bypasses Cloudflare | [08_DEPLOYMENT.md](08_DEPLOYMENT.md) |
| Application | Broken access control, forged requests, abuse | this document |
| Data | Leaks of secrets, media and personal data | this document |

Cloudflare is the first layer, not the only one. Every rule below holds even with Cloudflare off.

## Checklist for every new or changed endpoint

- [ ] Requires a valid access token, unless it is deliberately public
- [ ] Takes the caller's identity from the token, never from ids in the body or query
- [ ] Checks ownership (a member acts only on their own data) and scope (role, permission, community)
- [ ] Checks the target's state: profile is approved, of the opposite type where required, not blocked
- [ ] Validates input with a Pydantic schema, with length and range limits
- [ ] Does not expose contact details (email, mobile) through search, filters or error messages
- [ ] Is rate limited if it is public, sends a message, or costs money (OTP, email, SMS)
- [ ] Paginates, with a maximum page size
- [ ] Sends `Cache-Control: no-store` if the response is per-user
- [ ] Has a smoke-test case for "no token" and for "another member's data"

## Authentication and sessions

- Access tokens are short-lived (15 minutes); refresh tokens rotate and can be revoked.
- `JWT_SECRET_KEY` is a long random value, set once in `backend/.env` (shared by every module), different per environment.
- Passwords are hashed with bcrypt. OTPs and reset tokens expire and have attempt limits.
- Cookies are `Secure`, `HttpOnly` where possible, and `SameSite`.
- Rate limits apply to login, register, refresh, password reset, OTP send and OTP verify.

## Open security items

These are known gaps recorded in [REVIEW_AND_PLAN.md](REVIEW_AND_PLAN.md). Each must be closed
or confirmed already fixed before go-live.

| Item | Module |
|---|---|
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` enables the AdminGuard bypass and register-admin bypass | M01 |
| `POST /auth/register-admin` mints admins without authentication outside production mode | M01 |
| Default seed users (`admin/admin`, `superadmin/superadmin`, `bride/bride`, `groom/groom`): now created only in development/local/test or with `SEED_DEMO_USERS=true`; confirm it stays off in staging and production | M01 |
| The approval module trusts sender ids from the request body; interest list and status lack ownership checks; approve/reject lack a scope check | M06 / M14 |
| Profile browse and interest endpoints do not check target status, scope or profile type; `?search=` matches email and mobile; `?user_ids=` is unrestricted | M04 / M14 |
| Legacy `/uploads` selfies are served without authentication and never deleted | M02 / M14 |
| Rate limits missing on register, refresh, reset and OTP verify | M14 |
| Content-Security-Policy is report-only, not enforced | M14 |
| Mismatched `JWT_SECRET_KEY` and `INTERNAL_SERVICE_TOKEN` between services: resolved by the single backend `.env`; confirm | M01 |

## Secrets

- Secrets live only in `.env` files on the server or in the host's secret store. They are never in git,
  never in `NEXT_PUBLIC_*` variables, and never in logs or screenshots.
- Each environment has its own secrets. Development values are never reused in production.
- Razorpay secret and webhook keys are read only by the revenue module.
- AWS access uses an app-only IAM user with access to the one media bucket ([S3_SETUP.md](S3_SETUP.md)).
- A leaked secret is rotated immediately; see [10_OPERATIONS_RUNBOOK.md](10_OPERATIONS_RUNBOOK.md).

## Media and personal data

- The S3 bucket is private. Photos are reached only through short-lived signed URLs.
- EXIF and GPS data are stripped from every uploaded image.
- Photo visibility follows the member's `show_photos_to` setting and accepted interests.
- Verification selfies are visible to the member and to reviewing admins only.
- Admin actions on profiles, photos and payments are written to the audit log.

## Payments

- Checkout uses Razorpay's hosted script. Card data never touches this application.
- A payment is marked paid only after the server verifies the Razorpay signature or webhook.
- The webhook endpoint verifies the provider signature on every call and is idempotent.

## Dependencies

- `pip-audit` (already in `requirements-dev.txt`) and `npm audit` are run before each release.
- Dependency upgrades are their own change, with the full test run.

## Before go-live

Security sign-off is part of [09_PRODUCTION_READINESS.md](09_PRODUCTION_READINESS.md), gate 3.
