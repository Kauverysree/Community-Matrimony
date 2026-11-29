# 09 — Production readiness

Stage: Go live · Previous: [08_DEPLOYMENT.md](08_DEPLOYMENT.md) · Next: [10_OPERATIONS_RUNBOOK.md](10_OPERATIONS_RUNBOOK.md)

The project goes live when every gate below is complete. Each gate links to the
document that explains how to meet it. Gates are passed in order.

## Gate 1 — Features complete

- [ ] Modules M01–M12 delivered, each with a delivery report ([02_DEVELOPMENT_WORKFLOW.md](02_DEVELOPMENT_WORKFLOW.md))
- [ ] No page imports from `lib/demo/` or `lib/admin/dummy-data.ts`; those files are deleted
- [ ] Every item under "Static/mock business data" and "Missing backend capability" in [REVIEW_AND_PLAN.md](REVIEW_AND_PLAN.md) is closed
- [ ] Bride sees grooms, groom sees brides, driven by the database
- [ ] UI matches the approved mockups on desktop and mobile

## Gate 2 — Quality

- [ ] All backend tests pass, with zero known failures
- [ ] ESLint reports zero errors
- [ ] `tsc`, `npm test` and `npm run build` pass
- [ ] Every module's smoke script passes; E2E scripts pass
- [ ] Manual browser check done as bride, groom and admin ([04_TESTING_AND_QA.md](04_TESTING_AND_QA.md))
- [ ] Lighthouse run on the main pages and the results recorded

## Gate 3 — Security

- [ ] Every row in "Open security items" in [05_SECURITY.md](05_SECURITY.md) is closed
- [ ] `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false`; default seed users do not exist
- [ ] `register-admin` removed or protected
- [ ] Rate limits on all auth endpoints
- [ ] Content-Security-Policy enforced
- [ ] `pip-audit` and `npm audit` clean, or findings accepted in writing
- [ ] All production secrets are new and unique

## Gate 4 — External services

- [ ] AWS S3 production bucket set up and `scripts/s3_check.py` passes ([S3_SETUP.md](S3_SETUP.md))
- [ ] Existing media migrated with `scripts/migrate_media_to_s3.py`
- [ ] Razorpay live keys set, a real low-value payment made and refunded, webhook verified
- [ ] Email and SMS providers set up; OTP and password reset arrive
- [ ] Push notifications delivered to a real device

## Gate 5 — Infrastructure

- [ ] Hosting, domain and staging decisions made ([08_DEPLOYMENT.md](08_DEPLOYMENT.md))
- [ ] Reverse proxy routes the app and API hostnames, including the chat WebSocket
- [ ] Services run without `--reload`, restart on failure, and start on server boot
- [ ] PostgreSQL and Redis are not reachable from the internet
- [ ] Production configuration matches [07_ENVIRONMENTS_AND_CONFIG.md](07_ENVIRONMENTS_AND_CONFIG.md)
- [ ] Migrations run cleanly on an empty database and on a copy of current data

## Gate 6 — Cloudflare

- [ ] Every item in the go-live checklist in [06_CLOUDFLARE.md](06_CLOUDFLARE.md) is ticked
- [ ] Development rules 1–14 confirmed in the code; "Known gaps" list is empty

## Gate 7 — Operations

- [ ] Daily database backup running, and one restore tested ([10_OPERATIONS_RUNBOOK.md](10_OPERATIONS_RUNBOOK.md))
- [ ] Uptime check on the app and on `/readyz`
- [ ] Error and log collection in place, with no secrets or personal data in logs
- [ ] AWS spending alert set
- [ ] Rollback tested once

## Gate 8 — Legal and content

- [ ] Privacy policy and terms of service published and linked from sign-up
- [ ] Consent for photo, horoscope and contact-detail handling collected at registration
- [ ] Account deletion and data-removal process defined
- [ ] Refund and membership terms published
- [ ] Support contact published and monitored

This gate needs review by someone qualified in Indian data-protection and consumer law.
It is listed here so it is not forgotten, not as legal advice.

## Launch

- [ ] Full release procedure in [08_DEPLOYMENT.md](08_DEPLOYMENT.md) completed
- [ ] Smoke scripts pass against production
- [ ] First 24 hours: errors, logs, payments and sign-ups checked several times

## Sign-off

| Gate | Date | Checked by | Notes |
|---|---|---|---|
| 1 Features | | | |
| 2 Quality | | | |
| 3 Security | | | |
| 4 External services | | | |
| 5 Infrastructure | | | |
| 6 Cloudflare | | | |
| 7 Operations | | | |
| 8 Legal and content | | | |
