# Community Matrimony

A matrimony platform for brides, grooms and community admins: a Next.js web app
(`apps/web`) in front of one FastAPI backend (`backend/`) that hosts 19 modules,
with one PostgreSQL database (a schema per module), Redis, private AWS S3 media
and Cloudflare (Free plan) at the edge in production.

## Start here

| I want to… | Read |
|---|---|
| Run the project on my PC | [ai/guardrails/01_GETTING_STARTED.md](ai/guardrails/01_GETTING_STARTED.md) |
| Build a feature or module | [ai/guardrails/02_DEVELOPMENT_WORKFLOW.md](ai/guardrails/02_DEVELOPMENT_WORKFLOW.md) |
| Know the rules the code must follow | [ai/guardrails/03_CODING_STANDARDS.md](ai/guardrails/03_CODING_STANDARDS.md) |
| Understand how the system fits together | [ai/guardrails/ARCHITECTURE.md](ai/guardrails/ARCHITECTURE.md) |
| See what is built and what is left | [ai/guardrails/REVIEW_AND_PLAN.md](ai/guardrails/REVIEW_AND_PLAN.md) |
| Deploy (Render free plan, `render.yaml`) | [ai/guardrails/08_DEPLOYMENT.md](ai/guardrails/08_DEPLOYMENT.md) |
| Go to production | [ai/guardrails/09_PRODUCTION_READINESS.md](ai/guardrails/09_PRODUCTION_READINESS.md) |

The full, ordered documentation index is [ai/guardrails/README.md](ai/guardrails/README.md).
Coding agents must read [AGENTS.md](AGENTS.md) first.

## Quick start (Windows)

Needs PostgreSQL (database `community_matrimony`) and Redis running. First time:

```bat
python -m venv backend\.venv
backend\.venv\Scripts\pip install -r backend\requirements-dev.txt
copy backend\.env.example backend\.env
```

Then:

```bat
start_all.bat                :: the backend (every module, :8000) + web app (:3000)
```

- Web app: http://localhost:3000 (the sign-in screen is the landing page)
- Backend health: http://localhost:8000/health
- Module API docs: http://localhost:8000/<prefix>/docs, e.g. http://localhost:8000/auth/docs

Full setup is in [ai/guardrails/01_GETTING_STARTED.md](ai/guardrails/01_GETTING_STARTED.md).

## Deploy

`render.yaml` is a Render Blueprint for the free plan, created in its own Render
workspace: Postgres, Key Value (Redis), the backend and the web app. Steps and
free-plan limits are in [ai/guardrails/08_DEPLOYMENT.md](ai/guardrails/08_DEPLOYMENT.md).

## Repository layout

```
apps/web/            Next.js 16 frontend
backend/             the one FastAPI backend: app/main.py, app/modules/<module>/,
                     migrations/<module>/, tests/, alembic.ini, .env.example
scripts/             smoke tests, E2E test, S3 check and media migration
docker/              docker-compose.yml (Postgres, Redis, backend)
docs/                screenshots from test runs
knowledge_base/      functional specs (FRS, SRS, bride management, super admin)
ai/guardrails/       all project documentation (start at ai/guardrails/README.md) and agent guardrails
prompts/             prompt files for coding agents (they point into ai/guardrails/)
render.yaml          Render Blueprint (free plan)
start_all.bat        starts the backend and the web app for local development
```
