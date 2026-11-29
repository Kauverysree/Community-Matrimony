# 01 — Getting started (local development)

Stage: Develop · Next: [02_DEVELOPMENT_WORKFLOW.md](02_DEVELOPMENT_WORKFLOW.md)

## What you need

| Tool | Version used by the project |
|---|---|
| Windows 10/11 | the run scripts are `.bat` files |
| Python | 3.12 |
| Node.js + npm | a version supported by Next.js 16 |
| PostgreSQL | 16 |
| Redis | 7 |
| Google Chrome | for browser checks and the E2E script |

## Backend and ports

| Port | What |
|---|---|
| 3000 | web (Next.js, `apps/web`) |
| 8000 | the backend (`backend/`): every module in one process, under its own prefix |

Modules are mounted by prefix: `/auth`, `/master-data`, `/bride`, `/groom`, `/approval`,
`/community-admin`, `/revenue`, `/horoscope`, `/notifications`, `/chat`, `/documents`,
`/success`, `/reports`, `/cms`, `/ads`, `/settings`, `/roles-permissions`, `/audit-logs`,
`/support-ticket`. For example `http://localhost:8000/auth/api/v1/...`, the chat WebSocket
`ws://localhost:8000/chat/ws/chat/<conversation_id>`, API docs at `/<prefix>/docs` and the
sqladmin console at `/<prefix>/admin`.

The web app calls five modules directly: auth, horoscope, notifications, revenue and chat
(REST and WebSocket), all through `NEXT_PUBLIC_API_URL`.

## First-time setup

1. **Python environment.** One virtual environment for the whole backend:

   ```bat
   python -m venv backend\.venv
   backend\.venv\Scripts\pip install -r backend\requirements-dev.txt
   ```

2. **Database and Redis.** Start PostgreSQL and Redis, and create one database,
   `community_matrimony`. Each module keeps its tables in its own schema (`auth`, `bride`,
   `chat`, ...); the backend creates the schemas on startup.

3. **Environment files.** Copy `backend\.env.example` to `backend\.env` and fill it in
   (one file for every module). In `apps/web`, copy `.env.example` to `.env.local`.
   These values must agree:

   | Setting | Rule |
   |---|---|
   | `DATABASE_URL` | points at `community_matrimony` |
   | `INTERNAL_API_URL` / `PUBLIC_API_URL` | `http://127.0.0.1:8000` / `http://localhost:8000` |
   | `NEXT_PUBLIC_API_URL` (apps/web) | the backend origin, `http://localhost:8000` |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | matches `VAPID_PUBLIC_KEY` in `backend/.env` |

   The full list is in [07_ENVIRONMENTS_AND_CONFIG.md](07_ENVIRONMENTS_AND_CONFIG.md).

4. **Migrations and seed data.** Nothing to run by hand: on startup the backend creates the
   schemas, runs every module's `alembic upgrade head` (`RUN_MIGRATIONS=true`) and seeds.
   In development the demo logins (superadmin/admin/bride/groom, password = username) are
   created. To run one module's migrations yourself, from `backend\`:

   ```bat
   .venv\Scripts\alembic -n auth upgrade head
   ```

5. **Frontend packages.**

   ```bat
   cd apps\web
   npm install
   ```

## Daily use

```bat
start_all.bat        :: the backend (:8000) and the web app (:3000), each in its own window
```

`start_all.bat` runs `backend\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000`
from `backend\` and `npm run dev` in `apps\web`.

- Web app: http://localhost:3000
- Backend health: http://localhost:8000/health
- Auth API docs: http://localhost:8000/auth/docs

## Media in local development

With no AWS keys set, media is stored in a local `media/` folder
(`STORAGE_BACKEND=auto`). To use S3, follow [S3_SETUP.md](S3_SETUP.md).

## Docker (alternative)

`docker/docker-compose.yml` runs three containers: `db` (postgres:16, database
`community_matrimony`), `redis` and `backend` (port 8000). Run it from the repository root
with `docker compose -f docker/docker-compose.yml up --build`. The web app still runs with
`npm run dev`.

## Not part of local development

Cloudflare does nothing on `localhost`. The rules in [06_CLOUDFLARE.md](06_CLOUDFLARE.md)
still apply to the code you write, but none of them need Cloudflare running locally.
