# 08 — Deployment and automation

Stage: Ship · Previous: [07_ENVIRONMENTS_AND_CONFIG.md](07_ENVIRONMENTS_AND_CONFIG.md) · Next: [09_PRODUCTION_READINESS.md](09_PRODUCTION_READINESS.md)

This document sets the deployment. For the free/staging stage the hosting decision is made:
the Render free plan, in its own Render workspace, created from `render.yaml` at the repository root
(see "Render (free plan)" below). No CI pipeline exists in the repository yet; that and the
production hosting are built in M13 and M14.

## Decisions needed (production)

| Decision | Options | Note |
|---|---|---|
| Hosting | Render paid plan · one Linux VPS · Windows Server · another managed cloud platform | Staging already runs on the Render free plan |
| How the backend runs | Render web service · Docker Compose · native process under a service manager | `docker/docker-compose.yml` defines db, redis and backend |
| Database | Managed PostgreSQL · PostgreSQL on the same server | Managed adds automatic backups at a cost |
| Domain | - | Needed for Cloudflare |

## Render (free plan)

`render.yaml` is a Render Blueprint. It lives in a separate Render workspace because the free plan
allows one free Postgres and one free Key Value per workspace, and the owner's other project uses
another workspace. It creates, all in region `singapore`:

| Name | Type | Notes |
|---|---|---|
| `community-matrimony-db` | Postgres (free) | database `community_matrimony`, a schema per module |
| `community-matrimony-redis` | Key Value (free) | internal only (empty IP allow list) |
| `community-matrimony-api` | Python web service | `rootDir: backend`, health check `/health`, `ENVIRONMENT=staging` |
| `community-matrimony-web` | Node web service | rootDir `apps/web`, `npm ci && npm run build`, `npm start` |

The API start command is
`INTERNAL_API_URL=http://127.0.0.1:$PORT uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"`,
so modules call each other through the same process. Migrations run on startup because the free
plan has no pre-deploy command. `ENVIRONMENT` is `staging` because the free plan sleeps after idle
and has no persistent disk, and production mode refuses to start without live Razorpay keys.
Environment values are listed in [07_ENVIRONMENTS_AND_CONFIG.md](07_ENVIRONMENTS_AND_CONFIG.md).

### One-time steps

1. Sign in to Render and create a new workspace under the same login (workspace switcher -> New workspace).
2. In that workspace: New -> Blueprint -> pick the Community-Matrimony repository.
3. Render prompts for the `sync: false` values (AWS, VAPID, Razorpay keys). They may be left empty.
4. After the deploy finishes, sign in on the web service with a demo login (password = username):
   `superadmin`, `admin`, `communityadmin`, `bride` or `groom` (`SEED_DEMO_USERS=true` in render.yaml).
5. Before real members use the site, set `SEED_DEMO_USERS=false` and set `BOOTSTRAP_ADMIN_EMAIL` and a
   strong `BOOTSTRAP_ADMIN_PASSWORD` in the dashboard.

### Free-plan limits

Check Render's current free-plan terms; at the time of writing:

- Web services sleep after 15 minutes idle, so the first request after that takes about a minute.
- 750 free instance hours per workspace per month, shared by the two web services.
- The free Postgres expires 30 days after creation unless it is upgraded.
- No persistent disk: without the S3 settings, uploaded media is lost on every restart. Set the
  AWS variables ([S3_SETUP.md](S3_SETUP.md)) for real media storage.
- The free Key Value has no persistence; its contents can be lost on restart.
- `NEXT_PUBLIC_*` values are baked in at build time, so the web service must be redeployed after
  changing them.

## Target layout (production)

```
Cloudflare (proxy)
      ↓ 443 only, from Cloudflare IP ranges
      ├─ app.<domain>   → Next.js (next start, port 3000)
      └─ api.<domain>   → the one FastAPI backend; every module by path
                           (/auth, /chat, /revenue, ...; /chat/ws upgrades to WebSocket)
PostgreSQL and Redis: private network only, never exposed to the internet
Member media: private AWS S3 bucket
```

### No path-routing proxy needed

With one backend process, one hostname, `api.<domain>`, serves every module by path prefix
(`/auth/api/v1/...`, `/chat/ws/chat/<id>`, ...). The frontend has one variable,
`NEXT_PUBLIC_API_URL`, pointing at that origin. A reverse proxy in front of the backend is
optional (TLS termination on a VPS, for example), not a routing requirement.

Rules for whatever sits in front of the backend (Render, Cloudflare or a proxy):

- The chat WebSocket path passes `Upgrade` and `Connection` headers and has a long read timeout.
- `CF-Connecting-IP` is forwarded unchanged and API responses are not cached.
- Per-module `/<prefix>/docs` and `/<prefix>/admin` are restricted or switched off in production.

## Production build

| Part | Development | Production |
|---|---|---|
| Web | `npm run dev` | `npm ci`, `npm run build`, `npm start` |
| Backend | `uvicorn app.main:app --reload --port 8000` | `uvicorn app.main:app` without `--reload`, under a process manager (or Render) that restarts on failure |
| Migrations | run on startup (`RUN_MIGRATIONS=true`) | on startup (Render free plan); or `RUN_MIGRATIONS=false` and `alembic -n <module> upgrade head` per module, once per release, before the new code starts |
| Seed | demo accounts | roles, permissions and master data; `SEED_DEMO_USERS=false`; one super admin from `BOOTSTRAP_ADMIN_EMAIL`/`PASSWORD` |
| Logs | console windows | written to files or a log service, with rotation |

`backend/Dockerfile` installs only `backend/requirements.txt` and runs the one backend on port 8000.

## Release procedure

1. All checks in [04_TESTING_AND_QA.md](04_TESTING_AND_QA.md) pass on the release commit.
2. Tag the release in both repositories (root and `apps/web`).
3. Back up the database ([10_OPERATIONS_RUNBOOK.md](10_OPERATIONS_RUNBOOK.md)).
4. Deploy to staging, run migrations, run the smoke scripts against staging.
5. Deploy to production: the backend (migrations run first, at startup), then the web app.
6. Check `/health` and `/auth/readyz` on the backend, then sign in, search, send an interest, open chat and load a photo.
7. Watch errors and logs for 30 minutes.
8. If something is wrong, roll back.

## Rollback

- Code: redeploy the previous tag.
- Database: migrations have a working downgrade. A migration that drops or rewrites data is released
  in two steps (add new, switch code, remove old later) so the previous code keeps working.
- Media: nothing to roll back; objects are never overwritten in place.

## Automation (CI/CD) — to build

A pipeline in each repository that runs on every push and pull request:

| Stage | Web (`apps/web`) | Backend (`backend/`) |
|---|---|---|
| Install | `npm ci` | `pip install -r requirements-dev.txt` |
| Static checks | `npx tsc --noEmit`, `npm run lint` | lint and format check |
| Tests | `npm test` | `python -m pytest` (tests/auth, tests/chat) |
| Build | `npm run build` | Docker image build |
| Security | `npm audit` | `pip-audit` |
| Integration | - | start db, redis and backend with Compose, run `scripts/api_smoke_*.py` |
| Deploy | on a release tag, after manual approval | on a release tag, after manual approval |

Rules:

- A red pipeline blocks merging.
- Deployment is triggered by a tag, never by an ordinary push.
- Secrets are stored in the CI system's secret store, not in the workflow files.

Until the pipeline exists, the same stages are run by hand using the commands in
[04_TESTING_AND_QA.md](04_TESTING_AND_QA.md).

## Scheduled jobs to set up

| Job | Frequency |
|---|---|
| Database backup | daily |
| Backup restore test | monthly |
| Email/SMS worker for pending notifications | continuous |
| Cleanup of expired tokens and OTPs | daily |
| Dependency audit | weekly |

Abandoned media uploads are already cleaned by the S3 lifecycle rule in [S3_SETUP.md](S3_SETUP.md).
