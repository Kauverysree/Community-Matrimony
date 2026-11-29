# Chat Service

Real-time 1-to-1 messaging microservice: REST + WebSocket, Postgres-backed
persistence, Redis for pub/sub fan-out, presence, and typing state. Follows
the same conventions as every other service in this monorepo (see repo root
`docker/docker-compose.yml`): its own database, its own port, stateless JWT
verification against the shared `JWT_SECRET_KEY` minted by auth-service.

## Architecture

```
Next.js (apps/web)
   |            \
REST            WebSocket
   |                \
   +-------- FastAPI (chat-service, port 8019) --------+
   |                        |                          |
PostgreSQL (chat_db)    Redis (db index 3)      In-process
permanent data:         - chat:events pub/sub    ConnectionManager
conversations,          - presence:online:*      (per-instance socket
participants, messages  - typing:*  (short TTL)   registry)
```

- **Postgres is the only source of truth for messages.** A message is
  persisted before it is ever considered "sent" — both the REST
  `POST .../messages` endpoint and the WebSocket `message.send` handler call
  the same `ChatService.send_message` (`app/services/chat_service.py`),
  which writes to Postgres and only then publishes the Redis event.
- **Redis is never the message store.** It carries: (1) the `chat:events`
  pub/sub channel that fans a persisted event out to every chat-service
  instance so delivery is correct regardless of which instance a recipient's
  socket is attached to (`app/ws/relay.py`); (2) presence
  (`chat:presence:online:{user_id}`, a TTL'd connection-refcount, not tied to
  a single socket — multi-tab/multi-device safe); (3) typing indicators
  (`chat:typing:{conversation_id}:{user_id}`, short TTL, never touches
  Postgres).
- **Auth**: identical pattern to every other service — a local
  `get_current_user` (`app/core/security.py`) decodes the same HS256 JWT
  auth-service issues, no DB round trip, no second auth mechanism. WebSocket
  connections carry the token as a query param (`?token=...`) since browsers
  can't set custom headers on the WS handshake — same decode function, same
  secret.

## REST API (`/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/conversations` | List the caller's conversations, each with last message + unread count |
| POST | `/conversations` | `{recipient_user_id}` — get-or-create the 1-to-1 thread with that user |
| GET | `/conversations/{id}` | Conversation detail (403 if not a participant) |
| GET | `/conversations/{id}/messages?limit=&before=` | Cursor-paginated history, oldest→newest per page |
| POST | `/conversations/{id}/messages` | Send a message over REST (same persist+publish path as WS) |
| POST | `/conversations/{id}/read` | Mark the conversation read up to the latest message |

Every endpoint requires `Authorization: Bearer <token>` and enforces
conversation membership before any read or write — a `conversation_id`
belonging to someone else's thread always 403s, a nonexistent one 404s.
Errors use `{"error": {"code": ..., "message": ...}}` (see
`app/core/exceptions.py`).

## WebSocket

```
GET /ws/chat/{conversation_id}?token=<jwt>
```

Rejects (close code 1008) on missing/invalid token or non-membership, before
`accept()`. Once accepted, exchanges JSON envelopes:

```json
{"event": "message.send", "data": {"content": "Hi", "client_message_id": "..."}}
```

Server → client event types: `message.new`, `message.delivered`,
`message.read`, `typing.start`, `typing.stop`, `presence.online`,
`presence.offline` — always `{"event": "...", "data": {...}}`.

- `message.send` → persisted, the sender gets an immediate ack
  (`message.new` with the server-assigned id mapped back to their
  `client_message_id` for de-dup), other participants get the same event via
  the Redis relay.
- When a `message.new` is actually delivered to a locally-connected
  recipient socket, the relay flips the message `sent → delivered` and
  publishes `message.delivered` back to the sender.
- `typing.start` / `typing.stop` never touch Postgres.
- `message.read` is the WS equivalent of `POST .../read`.

## Database schema (`chat_db`)

- `conversations(id, status, created_at, updated_at)`
- `conversation_participants(id, conversation_id, user_id, joined_at, last_read_message_id, last_read_at)` — unique on `(conversation_id, user_id)`
- `messages(id, conversation_id, sender_id, message_type, content, status, created_at, updated_at, deleted_at)`

`sender_id` / `user_id` are bare UUIDs with no foreign key into auth-service
— every service in this repo owns a physically separate Postgres database,
so cross-service FKs aren't possible; authorization is enforced at the
application layer from the JWT `sub` claim instead (same convention as
`groom_profiles.user_id` etc.). `message_type` only accepts `"text"` today
(enforced in the Pydantic schema) but the column is a plain string so
`image`/`file`/`system` can be added later without a migration.

## Environment variables

See `.env.example`. Notably `REDIS_URL` points at **db index 3** on the
shared Redis container — index 1 is already used by auth-service's
cache/rate-limiter, so this avoids any key collision.

## Local setup

```bash
cd services/chat-service
python -m venv .venv && .venv/Scripts/activate   # or source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then point DATABASE_URL at a running Postgres on 5450
alembic upgrade head
uvicorn app.main:app --reload --port 8019
```

Or via the monorepo's `docker/docker-compose.yml`, which already wires up
`chat_db` (port 5450) and `chat_service` (port 8019):

```bash
docker compose -f docker/docker-compose.yml up chat_db redis chat_service
```

### Redis on Windows without admin rights / Docker

If Docker Desktop isn't available and Chocolatey/an MSI installer needs
elevation you don't have, use a portable (zip, no installer) Redis build
instead — no admin rights needed, nothing touches the system outside this
folder:

```bash
mkdir .redis-portable && cd .redis-portable
curl -sL -o redis.zip https://github.com/redis-windows/redis-windows/releases/download/8.10.1/Redis-8.10.1-Windows-x64-msys2.zip
unzip -q redis.zip
./Redis-*-Windows-x64-msys2/redis-server.exe --port 6379
```

`.redis-portable/` is gitignored — it's a downloaded binary, not source.
Point `REDIS_URL` at it as usual (`redis://localhost:6379/3`, the default in
`.env.example`).

### Testing the chat feature end-to-end

A `groom`/`groom` demo login now exists (mirroring the pre-existing
`bride`/`bride` one) and is linked to a real `GroomProfile`, so two browser
sessions can exchange messages:

1. Run auth-service's seed (`python -m app.db.seed`) and groom-service's
   seed (`python -m app.db.seed`) at least once against a fresh DB.
2. Log in as `bride`/`bride` in one browser (or normal window) and
   `groom`/`groom` in another (or an incognito window).
3. Open **Dashboard → Messages** in both, start a conversation, and send
   messages — they should arrive instantly in the other session, with
   typing indicators, online/offline status, and read receipts all live.

## Testing

```bash
cd services/chat-service
pip install -r requirements.txt   # includes pytest/pytest-asyncio/fakeredis
pytest -q
```

24 tests cover REST auth/authorization/CRUD, message pagination and
validation, read receipts/unread counts, WebSocket auth/authorization
rejection, message send+ack+persistence, and the Redis relay/fan-out layer
directly (see `tests/test_relay.py` for why true cross-connection delivery
is tested that way rather than through two concurrent WebSocket test
clients — a Starlette `TestClient` quirk, not a production limitation).

## Production deployment: WebSocket through a reverse proxy

This repo has no reverse proxy/API gateway for any service today — the
frontend calls each service's port directly. Whoever fronts this service
with a load balancer / reverse proxy in production must forward the
WebSocket upgrade explicitly. For nginx:

```nginx
location /ws/chat/ {
    proxy_pass http://chat_service_upstream;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 3600s;   # keep long-lived connections alive
}

location /api/v1/ {
    proxy_pass http://chat_service_upstream;
    proxy_set_header Host $host;
}
```

The frontend must use `wss://` (never `ws://`) once served over HTTPS —
set `NEXT_PUBLIC_CHAT_WS_URL=wss://chat.yourdomain.com` accordingly. Because
there's no sticky-session requirement for correctness (Redis Pub/Sub fans
every event out to all instances, see Architecture above), the load
balancer does not need session affinity — any instance can serve any
client's REST calls; only a given WebSocket connection itself must obviously
stay pinned to the instance it was accepted on for its own lifetime, which
plain TCP/HTTP upgrade semantics already guarantee.
