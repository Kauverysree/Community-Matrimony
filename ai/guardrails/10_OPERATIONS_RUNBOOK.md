# 10 — Operations runbook

Stage: Run · Previous: [09_PRODUCTION_READINESS.md](09_PRODUCTION_READINESS.md)

How the platform is watched, backed up and fixed once it is live. The tools named
as "to choose" are set up in M13/M14.

## Health checks

| Endpoint | Meaning |
|---|---|
| `/health` | Backend answers and lists its mounted modules |
| `/auth/healthz` | Process is alive |
| `/auth/readyz` | Backend can reach the database and Redis |

An uptime monitor (to choose) checks the app hostname and `/auth/readyz` on the backend
every few minutes and alerts by email or phone.

## What to watch

| Signal | Where | Act when |
|---|---|---|
| Uptime | uptime monitor | any check fails twice in a row |
| Errors (5xx) | backend logs, Cloudflare analytics | they rise above the normal level |
| Blocked and challenged requests | Cloudflare security events | real users are being blocked |
| Slow requests | backend logs | requests approach the 100-second proxy limit |
| Failed logins and OTP volume | backend logs (auth module) | sudden spikes (attack or abuse) |
| Payments | Razorpay dashboard, revenue module | a payment is captured but the membership is not active |
| Notifications | notifications module (`notifications` schema) | rows stay in `pending` |
| Disk, memory, CPU | server | above 80 % |
| AWS cost | AWS billing alert | alert fires |

## Backups

| What | How | Keep |
|---|---|---|
| PostgreSQL database `community_matrimony` (every module schema) | daily dump, stored off the server | 7 daily, 4 weekly |
| Member media | S3 bucket; enable versioning if accidental deletion is a concern | – |
| Configuration | `backend/.env` and `apps/web` env stored securely off the server | current + previous |

A backup that has never been restored is not a backup. Restore the database to a
test server every month and record the date.

## Common incidents

| Symptom | First checks |
|---|---|
| Whole site down | Cloudflare status and DNS → origin server reachable → backend running (`/health`) |
| Error 521/522/523 from Cloudflare | Origin is down, or its firewall is blocking Cloudflare's IP ranges |
| Error 524 from Cloudflare | A request ran past the proxy timeout; find it and move it to a background job |
| Error 525/526 from Cloudflare | Origin certificate missing or expired; SSL mode must be Full (strict) with a valid origin certificate |
| Every membership or notification call returns 401 | `JWT_SECRET_KEY` wrong or changed in the backend env |
| Chat messages arrive but no push | `INTERNAL_SERVICE_TOKEN` or VAPID keys missing, or `INTERNAL_API_URL` does not point at the backend itself |
| Photos do not load | `PUBLIC_API_URL` wrong, S3 keys or CORS wrong; run `scripts/s3_check.py` |
| Photo uploads fail | S3 CORS does not list the production app origin |
| Chat disconnects every minute or two | Heartbeat missing, or the proxy is not passing WebSocket upgrade headers |
| Everyone is rate limited together | Client IP is being read as Cloudflare's; `TRUST_CLOUDFLARE_HEADERS` is off |
| Real users see challenges or blocks | Check Cloudflare security events and relax the matching rule |
| Checkout returns 502 | Razorpay keys missing or wrong in the backend env |

## Incident steps

1. Confirm the problem and its scope: one user, one feature, or everyone.
2. If a release caused it, roll back first ([08_DEPLOYMENT.md](08_DEPLOYMENT.md)), then investigate.
3. Fix, verify with the smoke scripts, and watch for 30 minutes.
4. Write a short note: what happened, cause, fix, and what will prevent it. Add a row to the table above if it is new.

## Under attack

1. Turn on "Under Attack Mode" in Cloudflare.
2. Check that the origin accepts traffic from Cloudflare only.
3. Tighten the rate limiting rule and add a WAF rule for the attack pattern.
4. Turn the mode off when traffic returns to normal.

## Secret leaked

1. Rotate the secret immediately at its source (JWT secret, AWS key, Razorpay key, database password).
2. Update it in the backend (or web) environment and restart. Rotating `JWT_SECRET_KEY` signs everyone out.
3. Check logs and provider dashboards for misuse.
4. Find how it leaked and close that path.

## Routine maintenance

| Task | Frequency |
|---|---|
| Review errors, blocked requests and failed payments | weekly |
| Dependency audit (`pip-audit`, `npm audit`) and updates | monthly |
| Backup restore test | monthly |
| Review admin accounts and remove unused ones | monthly |
| Origin certificate and domain expiry check | quarterly |
| Review Cloudflare plan limits against real usage | quarterly |
