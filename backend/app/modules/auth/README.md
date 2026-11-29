# Auth Service

Owns registration, login, JWT issuance/rotation, OTP, password reset, and RBAC (roles/permissions) for the Community Matrimony platform. Runs on port **8001**.

## Layers (Clean Architecture)

```
app/
  api/v1/        routers only — no business logic
  services/      business logic (auth, token, otp, rbac, user)
  repositories/  data access (SQLAlchemy queries only)
  models/        SQLAlchemy ORM models
  schemas/       Pydantic request/response models
  core/          config, security (JWT/bcrypt), logging, exceptions, DI wiring
  db/            engine/session, seed script
alembic/         migrations
```

Rule: routers call services, services call repositories. Repositories never call services; services never touch the ORM `Session` object directly beyond flush.

## Setup

```bash
cd services/auth-service
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
copy .env.example .env       # then edit DATABASE_URL / JWT_SECRET_KEY
```

Create the database (Postgres must be running):

```sql
CREATE DATABASE "CommunityMatrimony2026";
```

Run migrations:

```bash
alembic upgrade head
```

Seed default roles/permissions (`admin`, `user`):

```bash
python -m app.db.seed
```

Run the service:

```bash
uvicorn app.main:app --reload --port 8001
```

Swagger UI: http://localhost:8001/docs

## Media storage (S3)

Member photos, verification selfies and horoscopes are stored in a private S3
bucket through `app/media/` (local `media/` folder when no AWS keys are set).
See `ai/guardrails/S3_SETUP.md` at the repo root for the AWS setup, and
`ai/guardrails/ARCHITECTURE.md` → *Media* for the flow. Tests: `pytest tests/test_media.py`
(uses moto for S3 — `pip install -r requirements-dev.txt`).

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | /api/v1/auth/register | Public | Create account |
| POST | /api/v1/auth/login | Public | Get access + refresh token |
| POST | /api/v1/auth/refresh-token | Public (valid refresh token) | Rotate access token |
| POST | /api/v1/auth/logout | Public (valid refresh token) | Revoke one refresh token |
| POST | /api/v1/auth/logout-all | Bearer | Revoke all sessions |
| POST | /api/v1/auth/password/forgot | Public | Request reset token (emailed via Notification Service) |
| POST | /api/v1/auth/password/reset | Public | Reset password with token |
| POST | /api/v1/auth/password/change | Bearer | Change password |
| POST | /api/v1/auth/otp/send | Public | Send OTP (email/SMS) |
| POST | /api/v1/auth/otp/verify | Public | Verify OTP, marks email/phone verified |
| GET | /api/v1/auth/me | Bearer | Current user profile + roles |
| GET | /api/v1/users/{id} | Bearer + `users:read` | Fetch a user by id |
| POST | /api/v1/rbac/roles | Bearer + `rbac:manage` | Create a role |
| POST | /api/v1/rbac/permissions | Bearer + `rbac:manage` | Create a permission |
| POST | /api/v1/rbac/roles/{name}/permissions | Bearer + `rbac:manage` | Attach permission to role |
| POST | /api/v1/rbac/users/{id}/roles | Bearer + `rbac:manage` | Attach role to user |

## Auth flow

1. `POST /register` creates the user and auto-assigns the `user` role.
2. `POST /login` verifies credentials, embeds roles + permissions as JWT claims, returns an access token (15 min) and a refresh token (30 days, opaque JWT whose SHA-256 hash is stored server-side so it can be revoked).
3. Every other service validates the access token's signature + `exp` + `type=access` claim locally (shared `JWT_SECRET_KEY`) — no round-trip to Auth Service needed for normal requests.
4. `POST /refresh-token` rotates: the old refresh token is revoked and a new pair is issued, re-reading roles/permissions from the DB so a revoked role take effect immediately on next rotation.

## Docker

```bash
docker build -t auth-service .
docker run -p 8001:8001 --env-file .env auth-service
```
