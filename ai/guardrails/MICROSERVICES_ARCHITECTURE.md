> **Historical (2026-11-29).** This document describes the former microservice layout
> (19 services under `services/<name>-service/`, one port and one database each). It is
> superseded by the single backend described in [ARCHITECTURE.md](ARCHITECTURE.md): one
> process, one database with a schema per module. Module code under
> `backend/app/modules/<module>/` corresponds to the old `services/<name>-service/app/`.

# Matrimony Platform — Microservices Architecture

**Status:** Pre-implementation blueprint
**Owner:** Platform Architecture
**Scope:** Defines every microservice, its contracts, data ownership, and the infrastructure that binds them. No application code is included by design — this is the reference every service must be built against.

## 0. Standardized Technology Stack

To avoid per-service technology drift, every service (unless noted) follows:

| Concern | Standard |
|---|---|
| Language/Framework | Python 3.12 + FastAPI (async), SQLAlchemy 2.0 + Alembic |
| Database | PostgreSQL 16 (one schema/instance per service) |
| Cache | Redis 7 (namespaced per service, `svc:<name>:*`) |
| Message Broker | RabbitMQ (command/task queues) + Kafka (event streaming, high-volume topics) — Kafka marked optional per service |
| Object Storage | MinIO (S3-compatible) |
| Search | Elasticsearch 8 |
| Auth | JWT (RS256) issued by Identity Service, validated at Gateway + service-level middleware |
| Background/Async Jobs | Celery (RabbitMQ broker, Redis result backend) |
| Scheduled Jobs | Centralized via Scheduler Service (no service runs its own cron) |
| Observability | OpenTelemetry SDK → Prometheus (metrics), Loki (logs), Grafana (dashboards), Tempo/Jaeger (traces) |
| Inter-service sync calls | REST over internal network / service mesh, OpenAPI-documented |
| Inter-service async calls | RabbitMQ topic exchanges + Kafka topics, CloudEvents-formatted payloads |
| Containerization | Docker, one image per service, orchestrated via Kubernetes (Docker Compose for local dev) |

Each microservice is a **deployable unit with its own database** — no service reaches into another's schema. All cross-service reads go through REST APIs or cached read-models; all cross-service side effects go through events.

---

# 1. Gateway Service

## Purpose
Single public entry point for all client traffic (web, mobile, admin panel); shields internal topology from the outside world.

## Responsibilities
- Request routing to downstream services by path/host
- TLS termination, request/response transformation
- Centralized JWT validation and claim propagation (`X-User-Id`, `X-User-Role`)
- Rate limiting, IP allow/deny lists, request size limits
- API versioning (`/v1`, `/v2`) and deprecation headers
- Aggregation for BFF-style composite endpoints (e.g., dashboard summary)

## Business Features
- Unified `/api/*` surface for mobile & web clients
- Per-client rate limiting tiers (free vs premium users)
- Maintenance-mode toggle (serve 503 with retry-after during deploys)

## APIs Owned
- No domain APIs — exposes routing rules only (`/gateway/routes`, `/gateway/health`) for internal ops

## Database Tables
- None (stateless) — routing config stored in Redis/etcd, not a relational DB

## Events Published
- `gateway.rate_limit.exceeded`
- `gateway.request.blocked`

## Events Consumed
- `identity.session.revoked` (to bust cached JWT validation entries)

## External Dependencies
- Identity Service (token introspection fallback)
- Redis (rate-limit counters, route cache)

## Authentication Required
- Validates JWT on every protected route; public routes explicitly allow-listed (login, register, health)

## Cache Usage
- Redis: route table cache, rate-limit sliding-window counters, revoked-token denylist (short TTL)

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- None (stateless request path)

## Scheduled Jobs
- Periodic route-table refresh from service registry (every 30s)

## Environment Variables
```
GATEWAY_PORT
JWT_PUBLIC_KEY_URL
REDIS_URL
RATE_LIMIT_DEFAULT_RPM
SERVICE_REGISTRY_URL
CORS_ALLOWED_ORIGINS
```

## Folder Structure
```
gateway/
  src/
    routes/
    middleware/ (auth, rate-limit, logging)
    config/
  Dockerfile
```

## Future Scalability Notes
- Move to Kong/Envoy/NGINX+Lua or a managed API Gateway once custom logic stabilizes
- Add canary/blue-green routing rules per service
- Consider service mesh (Istio/Linkerd) for east-west traffic once service count > ~15

---

# 2. Identity Service

## Purpose
Sole authority for authentication, session, and identity federation — every other service trusts its issued tokens.

## Responsibilities
- Registration (email/phone), login, logout
- Password hashing (Argon2id), password reset
- OTP generation/verification (SMS/email)
- Social login: Google, Apple
- JWT issuance (access + refresh), rotation, revocation
- Device/session tracking, multi-device logout

## Business Features
- Sign up with email or mobile
- OTP-based mobile verification
- "Login with Google" / "Login with Apple"
- Forgot password / reset password flow
- Remember-me / persistent sessions
- Force logout from all devices

## APIs Owned
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/otp/send`, `POST /auth/otp/verify`
- `POST /auth/google`, `POST /auth/apple`
- `POST /auth/refresh-token`
- `POST /auth/logout`, `POST /auth/logout-all`
- `POST /auth/password/forgot`, `POST /auth/password/reset`
- `GET /auth/sessions`

## Database Tables
- `identities` (id, email, phone, password_hash, status, created_at)
- `oauth_accounts` (identity_id, provider, provider_user_id)
- `otp_codes` (identity_id, code_hash, channel, expires_at, attempts)
- `refresh_tokens` (id, identity_id, token_hash, device_info, expires_at, revoked_at)
- `login_sessions` (id, identity_id, ip, user_agent, created_at)

## Events Published
- `identity.user.registered`
- `identity.user.login_succeeded`
- `identity.user.login_failed`
- `identity.session.revoked`
- `identity.password.reset`

## Events Consumed
- `report.user.suspended` (force-revoke sessions)
- `admin.user.deactivated`

## External Dependencies
- Google OAuth API, Apple Sign-In API
- SMS Service (OTP delivery)
- Email Service (verification, reset links)

## Authentication Required
- Public for register/login/OTP/social endpoints; JWT required for session management endpoints

## Cache Usage
- Redis: OTP attempt counters, login rate-limiting, refresh-token blocklist

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Async welcome-event publish after registration
- Async OTP delivery dispatch

## Scheduled Jobs
- Expired OTP cleanup (via Scheduler Service trigger)
- Expired refresh-token purge

## Environment Variables
```
DATABASE_URL
JWT_PRIVATE_KEY
JWT_PUBLIC_KEY
ACCESS_TOKEN_TTL
REFRESH_TOKEN_TTL
GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
APPLE_CLIENT_ID / APPLE_TEAM_ID / APPLE_KEY_ID / APPLE_PRIVATE_KEY
OTP_LENGTH / OTP_TTL_SECONDS
SMS_SERVICE_URL
EMAIL_SERVICE_URL
```

## Folder Structure
```
identity-service/
  app/
    api/ (routes)
    models/
    schemas/
    services/ (oauth, otp, token)
    repositories/
    core/ (security, config)
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Split OTP/social-login into a dedicated "auth-providers" sub-module if provider count grows
- Move to hardware-backed key signing (KMS) for JWT private key
- Add WebAuthn/passkey support as a future auth method

---

# 3. User Service

## Purpose
Owns the canonical user profile: personal details, family details, and profile completion state.

## Responsibilities
- Store/update profile data (name, DOB, gender, religion, caste, education, occupation, family info)
- Track profile completion percentage
- Expose public/private profile views with field-level visibility rules
- Emit profile lifecycle events for downstream services (search indexing, recommendations)

## Business Features
- Multi-step profile creation wizard
- Edit profile / family details / horoscope details
- Profile completeness meter
- Privacy controls (hide contact info, hide photo from non-connections)

## APIs Owned
- `POST /users` (create profile shell, called post-registration)
- `GET /users/{id}`, `PATCH /users/{id}`
- `GET /users/{id}/completion`
- `PATCH /users/{id}/privacy-settings`
- `GET /users/{id}/public-profile`

## Database Tables
- `user_profiles` (id, identity_id, name, dob, gender, height, marital_status, religion, caste, mother_tongue, ...)
- `family_details` (user_id, father_occupation, mother_occupation, siblings, family_type, family_status)
- `education_details` (user_id, degree, institution, field_of_study)
- `occupation_details` (user_id, job_title, company, income_range)
- `privacy_settings` (user_id, field_name, visibility_level)
- `profile_completion` (user_id, percentage, missing_fields)

## Events Published
- `user.profile.created`
- `user.profile.updated`
- `user.profile.completed`
- `user.profile.deleted`

## Events Consumed
- `identity.user.registered` (create profile shell)
- `verification.profile.verified` (update verification badge)
- `media.photo.approved` (link primary photo)
- `report.user.suspended` (mark profile hidden)

## External Dependencies
- Location Service (city/state/country lookups)
- Media Service (profile photo references)

## Authentication Required
- JWT required for all write operations; read operations vary by visibility rules

## Cache Usage
- Redis: hot profile read-cache (`user:profile:{id}`), completion-percentage cache

## Storage Usage
- None directly (photo binaries live in Media Service; this service stores references only)

## Search Usage
- Publishes profile documents consumed by Search Service's indexer (not a direct ES writer itself)

## Background Jobs
- Recompute profile-completion percentage on field update
- Publish `user.profile.updated` fan-out event

## Scheduled Jobs
- Nightly stale-profile report (profiles incomplete > 30 days) → Notification Service trigger

## Environment Variables
```
DATABASE_URL
REDIS_URL
LOCATION_SERVICE_URL
MEDIA_SERVICE_URL
EVENT_BUS_URL
```

## Folder Structure
```
user-service/
  app/
    api/
    models/
    schemas/
    services/
    repositories/
    events/ (publishers, consumers)
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Split family/education/occupation into a "profile-attributes" service if schema churn grows
- Introduce CQRS read-model for public-profile view to reduce DB load under search-driven traffic
- Add GraphQL federation layer if client-side over/under-fetching becomes a problem

---

# 4. Partner Preference Service

## Purpose
Owns each user's desired-match criteria, used as structured filters by Search and Recommendation services.

## Responsibilities
- CRUD for partner preferences (age range, height range, religion, caste, location, education, income)
- Preference-completeness validation
- Provide structured preference payloads to Search/Recommendation via REST

## Business Features
- "Who I'm looking for" preference form
- Edit/update partner preferences anytime
- Preference-based match suggestions trigger

## APIs Owned
- `POST /preferences`, `GET /preferences/{userId}`, `PATCH /preferences/{userId}`
- `GET /preferences/{userId}/summary`

## Database Tables
- `partner_preferences` (user_id, age_min, age_max, height_min, height_max, religion[], caste[], location[], education[], income_min)

## Events Published
- `preference.updated`

## Events Consumed
- `user.profile.created` (seed default preferences from user's own attributes)

## External Dependencies
- User Service (default seeding), Location Service (region lookups)

## Authentication Required
- JWT required; user can only modify own preferences

## Cache Usage
- Redis: preference cache keyed by `pref:{userId}` for fast Search/Recommendation reads

## Storage Usage
- None

## Search Usage
- None directly — preferences are consumed by Search Service to build ES queries

## Background Jobs
- None

## Scheduled Jobs
- None

## Environment Variables
```
DATABASE_URL
REDIS_URL
USER_SERVICE_URL
LOCATION_SERVICE_URL
```

## Folder Structure
```
partner-preference-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Merge into User Service if preference data stays simple and low-traffic; keep separate only if preference-matching logic grows complex
- Add weighted-preference support (must-have vs nice-to-have) for smarter recommendations

---

# 5. Profile Verification Service

## Purpose
Handles identity/KYC verification so other users can trust a profile is genuine.

## Responsibilities
- ID-proof document intake (Aadhaar/Passport/Driving License/etc.)
- Third-party KYC API integration + manual admin review workflow
- Verification badge issuance and revocation

## Business Features
- Upload ID proof for verification
- "Verified Profile" badge
- Manual re-verification requests
- Rejection reason & re-submission flow

## APIs Owned
- `POST /verification/submit`
- `GET /verification/{userId}/status`
- `POST /verification/{id}/approve` (admin)
- `POST /verification/{id}/reject` (admin)

## Database Tables
- `verification_requests` (id, user_id, doc_type, doc_ref, status, reviewer_id, rejection_reason, created_at)
- `verification_audit_log` (request_id, actor_id, action, timestamp)

## Events Published
- `verification.submitted`
- `verification.profile.verified`
- `verification.profile.rejected`

## Events Consumed
- `media.document.uploaded` (doc ready for review)
- `moderation.document.flagged` (AI pre-screen result)

## External Dependencies
- Third-party KYC provider (e.g., Aadhaar eKYC / IDfy / Onfido-equivalent)
- Media Service (document storage reference)
- Moderation Service (AI pre-screening)

## Authentication Required
- JWT for user submission; Admin role required for approve/reject endpoints

## Cache Usage
- Redis: verification-status cache for quick profile-badge lookups

## Storage Usage
- References documents stored in Media/File Storage Service (does not store binaries itself)

## Search Usage
- None

## Background Jobs
- Async call to third-party KYC API, poll/callback handling

## Scheduled Jobs
- SLA reminder: flag verification requests pending > 48h for admin follow-up

## Environment Variables
```
DATABASE_URL
REDIS_URL
KYC_PROVIDER_API_KEY
MEDIA_SERVICE_URL
MODERATION_SERVICE_URL
```

## Folder Structure
```
verification-service/
  app/
    api/
    models/
    schemas/
    services/ (kyc_provider, review_workflow)
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Add automated document OCR + face-match to cut manual review volume
- Support tiered verification (basic phone/email vs full KYC) for regional rollouts

---

# 6. Media Service

## Purpose
Central pipeline for all user-uploaded photos, videos, and documents, including derived assets.

## Responsibilities
- Accept uploads, validate type/size, virus-scan
- Generate thumbnails/transcoded variants
- Serve signed URLs for private media
- Track media ownership and moderation state

## Business Features
- Multiple profile photos with primary-photo selection
- Introduction video upload
- Document upload for KYC
- Auto-thumbnail + watermarking for free-tier previews

## APIs Owned
- `POST /media/upload`
- `GET /media/{id}`
- `DELETE /media/{id}`
- `GET /media/{id}/thumbnail`
- `PATCH /media/{userId}/primary-photo`

## Database Tables
- `media_assets` (id, owner_id, type, mime_type, storage_key, status, size_bytes, created_at)
- `media_variants` (media_id, variant_type, storage_key, width, height)
- `media_moderation_state` (media_id, status, flagged_reason)

## Events Published
- `media.photo.uploaded`
- `media.photo.approved`
- `media.document.uploaded`
- `media.video.processed`

## Events Consumed
- `moderation.photo.reviewed` (update approval state)

## External Dependencies
- File Storage Service (MinIO/S3) for binary persistence
- Moderation Service (AI photo review)

## Authentication Required
- JWT required for upload/delete; signed-URL read access for viewing

## Cache Usage
- Redis: signed-URL cache, thumbnail-ready flag cache

## Storage Usage
- Primary consumer of File Storage Service — all binaries (photos, videos, documents) stored there, this service manages metadata only

## Search Usage
- None

## Background Jobs
- Thumbnail generation (image resize pipeline)
- Video transcoding (multiple resolutions)
- Virus/malware scan on upload

## Scheduled Jobs
- Orphaned-media cleanup (uploads never linked to a profile after 24h)

## Environment Variables
```
DATABASE_URL
REDIS_URL
FILE_STORAGE_SERVICE_URL
MAX_UPLOAD_SIZE_MB
ALLOWED_MIME_TYPES
MODERATION_SERVICE_URL
THUMBNAIL_SIZES
```

## Folder Structure
```
media-service/
  app/
    api/
    models/
    schemas/
    services/ (thumbnailer, transcoder, virus_scan)
    workers/ (celery tasks)
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Move heavy transcoding to a dedicated worker pool/queue with autoscaling (GPU-backed for video)
- Add CDN-backed edge caching for public thumbnails
- Consider event-driven serverless functions for thumbnail generation at scale

---

# 7. Search Service

## Purpose
Powers fast, filterable, ranked profile discovery via Elasticsearch.

## Responsibilities
- Maintain an Elasticsearch index of searchable profile documents
- Serve filter-based and free-text search queries
- Combine partner-preference defaults with user-specified filters

## Business Features
- Basic search (age, religion, location)
- Advanced search (education, income, caste, horoscope match)
- Saved searches, search alerts
- "New matches since last visit" search

## APIs Owned
- `POST /search/profiles`
- `GET /search/filters/options`
- `POST /search/saved`, `GET /search/saved/{userId}`

## Database Tables
- `saved_searches` (id, user_id, filters_json, created_at)
- `search_alerts` (id, user_id, filters_json, frequency)
- (Profile documents themselves live only in Elasticsearch, not Postgres)

## Events Published
- `search.alert.matched`

## Events Consumed
- `user.profile.updated` / `user.profile.created` / `user.profile.deleted` (reindex ES document)
- `verification.profile.verified` (update badge field in index)
- `interest.blocked` / `report.user.suspended` (exclude from search results)

## External Dependencies
- Elasticsearch cluster
- User Service (fallback profile detail fetch)
- Location Service (geo filters)

## Authentication Required
- JWT required for all search endpoints (results scoped by visibility/block rules)

## Cache Usage
- Redis: cache of frequent filter-combination results (short TTL), filter-options cache

## Storage Usage
- None

## Search Usage
- Primary owner of the `profiles` Elasticsearch index (mappings, analyzers, synonym lists for caste/community names)

## Background Jobs
- Consumer worker that reindexes documents on profile-change events

## Scheduled Jobs
- Nightly full-reindex reconciliation job (drift correction)
- Saved-search alert evaluation (via Scheduler Service trigger)

## Environment Variables
```
ELASTICSEARCH_URL
DATABASE_URL
REDIS_URL
USER_SERVICE_URL
LOCATION_SERVICE_URL
INDEX_NAME
```

## Folder Structure
```
search-service/
  app/
    api/
    models/
    schemas/
    services/ (query_builder, indexer)
    consumers/
  Dockerfile
```

## Future Scalability Notes
- Shard ES index by region once profile count grows into millions
- Add vector search (embeddings) alongside keyword search for semantic "similar profile" queries
- Introduce query result caching layer keyed by filter hash for popular searches

---

# 8. Recommendation Service

## Purpose
Generates ranked match suggestions using preference-matching heuristics and ML scoring.

## Responsibilities
- Compute compatibility/match scores between users
- Serve "Daily Matches", "Nearby Profiles", "Because you liked X" feeds
- Continuously retrain/refresh scoring models from interaction signals

## Business Features
- Daily recommended matches
- Match-percentage score on profile cards
- Nearby profiles (geo-based)
- "Similar to profiles you liked" suggestions

## APIs Owned
- `GET /recommendations/{userId}/daily`
- `GET /recommendations/{userId}/nearby`
- `GET /recommendations/{userId}/match-score/{targetId}`

## Database Tables
- `match_scores` (user_id, target_id, score, computed_at)
- `recommendation_feedback` (user_id, target_id, action, timestamp) [signal for retraining]
- `model_versions` (id, trained_at, metrics_json)

## Events Published
- `recommendation.batch.generated`

## Events Consumed
- `interest.sent` / `interest.accepted` / `interest.rejected` (feedback signal)
- `user.profile.updated`, `preference.updated` (recompute trigger)
- `activity.profile.viewed` (implicit signal)

## External Dependencies
- Search Service (candidate pool retrieval)
- Location Service (nearby geo queries)
- Partner Preference Service

## Authentication Required
- JWT required for all endpoints

## Cache Usage
- Redis: precomputed daily-match list per user (`reco:daily:{userId}`), TTL 24h

## Storage Usage
- Model artifacts stored in File Storage Service (versioned)

## Search Usage
- Queries Search Service's ES index for candidate generation before scoring

## Background Jobs
- Nightly batch recommendation generation per active user
- Model retraining pipeline (offline, feature store → train → publish)

## Scheduled Jobs
- Daily match-batch generation (triggered by Scheduler Service, off-peak hours)
- Weekly model retrain job

## Environment Variables
```
DATABASE_URL
REDIS_URL
SEARCH_SERVICE_URL
LOCATION_SERVICE_URL
MODEL_ARTIFACT_STORE_URL
FEATURE_STORE_URL
```

## Folder Structure
```
recommendation-service/
  app/
    api/
    models/
    schemas/
    services/ (scoring, candidate_generation)
    ml/ (training pipeline, feature_engineering)
  Dockerfile
```

## Future Scalability Notes
- Move scoring to a dedicated feature-store + real-time inference service (e.g., Feast + Triton) as ML maturity grows
- Introduce A/B testing framework for ranking algorithm changes
- Precompute embeddings for approximate-nearest-neighbor matching at scale

---

# 9. Interest Service

## Purpose
Manages the "express interest" courtship workflow between users.

## Responsibilities
- Send/accept/reject/withdraw interest requests
- Track interest state machine and history
- Enforce daily interest-sending limits (tier-based)

## Business Features
- Send interest to a profile
- Accept/reject received interest
- Withdraw a sent interest
- "Mutual interest" detection (unlocks chat)
- Interest limits for free vs premium users

## APIs Owned
- `POST /interests`
- `PATCH /interests/{id}/accept`
- `PATCH /interests/{id}/reject`
- `DELETE /interests/{id}` (withdraw)
- `GET /interests/sent`, `GET /interests/received`

## Database Tables
- `interests` (id, sender_id, receiver_id, status, created_at, responded_at)
- `interest_limits` (user_id, date, count)

## Events Published
- `interest.sent`
- `interest.accepted`
- `interest.rejected`
- `interest.withdrawn`
- `interest.mutual_match`

## Events Consumed
- `subscription.plan.changed` (update daily limit tier)
- `report.user.suspended` (block interest actions)

## External Dependencies
- Subscription Service (limit tier lookup)
- User Service (recipient existence check)

## Authentication Required
- JWT required for all endpoints

## Cache Usage
- Redis: daily interest-count counters (`interest:count:{userId}:{date}`)

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Mutual-match detection worker (checks reverse interest on accept)

## Scheduled Jobs
- Daily reset of interest-limit counters (midnight, via Scheduler Service)
- Auto-expire stale pending interests (> 30 days)

## Environment Variables
```
DATABASE_URL
REDIS_URL
SUBSCRIPTION_SERVICE_URL
USER_SERVICE_URL
```

## Folder Structure
```
interest-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Add "SuperInterest" premium feature (highlighted, limited-quantity interest)
- Partition table by date range once volume grows into hundreds of millions of rows

---

# 10. Chat Service

## Purpose
Enables real-time and asynchronous messaging between mutually-matched users.

## Responsibilities
- Message persistence, delivery, and history
- Read receipts, typing indicators (via WebSocket Service)
- Media-in-chat handling (delegates binary storage to Media Service)
- Conversation-level access control (only mutual matches can chat)

## Business Features
- 1:1 text chat
- Send photo/media in chat
- Read receipts ("seen")
- Typing indicator
- Block/mute conversation

## APIs Owned
- `POST /conversations`
- `GET /conversations/{userId}`
- `POST /conversations/{id}/messages`
- `GET /conversations/{id}/messages`
- `PATCH /messages/{id}/read`

## Database Tables
- `conversations` (id, user_a_id, user_b_id, created_at, last_message_at)
- `messages` (id, conversation_id, sender_id, content, type, media_ref, created_at)
- `message_receipts` (message_id, user_id, delivered_at, read_at)

## Events Published
- `chat.message.sent`
- `chat.message.read`
- `chat.conversation.started`

## Events Consumed
- `interest.mutual_match` (auto-create conversation)
- `report.user.blocked` (disable conversation)

## External Dependencies
- WebSocket Service (real-time delivery, typing/presence)
- Media Service (in-chat media)
- Notification Service (offline message push)

## Authentication Required
- JWT required; conversation access limited to its two participants

## Cache Usage
- Redis: unread-count per user, recent-message cache for conversation list preview, typing-indicator ephemeral state

## Storage Usage
- Chat media delegated to Media/File Storage Service; this service stores only references

## Search Usage
- Optional: message search index in Elasticsearch (`chat_messages`) for in-app message search

## Background Jobs
- Fan-out push notification for messages to offline users

## Scheduled Jobs
- Message-retention cleanup per data-policy (if applicable)

## Environment Variables
```
DATABASE_URL
REDIS_URL
WEBSOCKET_SERVICE_URL
MEDIA_SERVICE_URL
NOTIFICATION_SERVICE_URL
ELASTICSEARCH_URL (optional message search)
```

## Folder Structure
```
chat-service/
  app/
    api/
    models/
    schemas/
    services/
    consumers/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Shard conversations by user-id hash across DB partitions at scale
- Move real-time fan-out fully to WebSocket Service + Kafka for horizontal scaling
- Add end-to-end encryption option for premium/privacy-focused tier

---

# 11. Notification Service

## Purpose
Central orchestrator for all outbound user notifications across channels.

## Responsibilities
- Route notification requests to the correct channel service (push/email/SMS/WhatsApp)
- Respect per-user notification preferences and quiet hours
- Track delivery status and retries

## Business Features
- New interest / mutual match notifications
- New message push notification
- Profile-verification status updates
- Subscription renewal reminders
- Marketing/broadcast announcements

## APIs Owned
- `POST /notifications/send`
- `GET /notifications/{userId}` (in-app notification feed)
- `PATCH /notifications/{userId}/preferences`
- `PATCH /notifications/{id}/read`

## Database Tables
- `notifications` (id, user_id, type, title, body, channel, status, created_at)
- `notification_preferences` (user_id, channel, category, enabled)
- `notification_templates` (id, type, channel, template_body)

## Events Published
- `notification.sent`
- `notification.failed`

## Events Consumed
- Nearly all domain events (`interest.*`, `chat.message.sent`, `verification.*`, `subscription.*`, `payment.*`, `report.*`) — this service is the primary fan-in consumer for user-facing alerts

## External Dependencies
- Email Service, SMS Service, WhatsApp Service (channel dispatch)
- User Service (contact info lookup)

## Authentication Required
- JWT required for in-app feed/preferences endpoints; internal service-to-service calls use service auth tokens

## Cache Usage
- Redis: unread in-app notification count per user

## Storage Usage
- None directly

## Search Usage
- None

## Background Jobs
- Template rendering + channel dispatch worker (consumes from RabbitMQ queue)
- Retry-with-backoff for failed deliveries

## Scheduled Jobs
- Digest notifications (daily/weekly summary email) via Scheduler Service

## Environment Variables
```
DATABASE_URL
REDIS_URL
EMAIL_SERVICE_URL
SMS_SERVICE_URL
WHATSAPP_SERVICE_URL
RABBITMQ_URL
```

## Folder Structure
```
notification-service/
  app/
    api/
    models/
    schemas/
    services/ (router, template_engine)
    consumers/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Introduce a rules engine for smart channel selection (push first, SMS fallback if unread after N minutes)
- Add per-tenant/regional template localization
- Consider dedicated notification-preferences microservice if preference logic grows complex

---

# 12. Subscription Service

## Purpose
Owns membership plans, tiers, and the benefits/entitlements they unlock.

## Responsibilities
- Plan catalog management (Free, Silver, Gold, Platinum, etc.)
- User subscription lifecycle (activate, renew, cancel, expire)
- Entitlement resolution (what features/limits a user currently has)

## Business Features
- View/compare plans
- Subscribe/upgrade/downgrade
- Auto-renewal management
- Benefit enforcement (interest limits, contact views, profile boost)

## APIs Owned
- `GET /plans`
- `POST /subscriptions`
- `GET /subscriptions/{userId}/current`
- `PATCH /subscriptions/{id}/cancel`
- `GET /subscriptions/{userId}/entitlements`

## Database Tables
- `plans` (id, name, price, duration_days, benefits_json)
- `subscriptions` (id, user_id, plan_id, status, start_date, end_date, auto_renew)
- `subscription_history` (id, user_id, plan_id, action, timestamp)

## Events Published
- `subscription.plan.changed`
- `subscription.activated`
- `subscription.expired`
- `subscription.cancelled`

## Events Consumed
- `payment.completed` (activate subscription)
- `payment.failed` (retry/cancel flow)
- `payment.refunded` (revoke subscription)

## External Dependencies
- Payment Service (checkout initiation, webhook confirmation)

## Authentication Required
- JWT required for all user-facing endpoints

## Cache Usage
- Redis: active-entitlement cache per user (`sub:entitlements:{userId}`) — heavily read by Interest/Search/Chat services

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Entitlement-cache invalidation on plan change

## Scheduled Jobs
- Daily expiry sweep (mark expired subscriptions, downgrade to Free)
- Renewal reminder trigger (T-3 days) via Scheduler Service

## Environment Variables
```
DATABASE_URL
REDIS_URL
PAYMENT_SERVICE_URL
```

## Folder Structure
```
subscription-service/
  app/
    api/
    models/
    schemas/
    services/
    consumers/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Support regional/currency-specific pricing tables
- Add usage-based add-ons (buy extra interest credits) alongside flat plans

---

# 13. Payment Service

## Purpose
Handles all monetary transactions, gateway integration, and financial records — isolated for PCI-scope containment.

## Responsibilities
- Payment intent creation and checkout session handling
- Gateway integration (Razorpay, Stripe)
- Invoice generation, refund processing
- Reconciliation and transaction ledger

## Business Features
- Pay for subscription plans
- Multiple payment methods (card, UPI, wallet)
- Download invoice/receipt
- Request refund

## APIs Owned
- `POST /payments/checkout`
- `POST /payments/webhook/razorpay`, `POST /payments/webhook/stripe`
- `GET /payments/{userId}/history`
- `GET /invoices/{id}`
- `POST /payments/{id}/refund`

## Database Tables
- `transactions` (id, user_id, gateway, amount, currency, status, gateway_ref, created_at)
- `invoices` (id, transaction_id, invoice_number, pdf_ref, issued_at)
- `refunds` (id, transaction_id, amount, status, reason, created_at)

## Events Published
- `payment.completed`
- `payment.failed`
- `payment.refunded`

## Events Consumed
- `subscription.activation.requested` (initiate checkout)

## External Dependencies
- Razorpay API, Stripe API
- File Storage Service (invoice PDFs)

## Authentication Required
- JWT required for user endpoints; webhook endpoints authenticated via gateway signature verification (not JWT)

## Cache Usage
- Redis: idempotency-key cache for webhook deduplication

## Storage Usage
- Generated invoice PDFs stored via File Storage Service

## Search Usage
- None

## Background Jobs
- Invoice PDF generation
- Webhook event processing queue (async, idempotent)
- Reconciliation job matching gateway settlement reports to internal ledger

## Scheduled Jobs
- Daily reconciliation report
- Retry queue for failed webhook processing

## Environment Variables
```
DATABASE_URL
REDIS_URL
RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET
STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET
FILE_STORAGE_SERVICE_URL
```

## Folder Structure
```
payment-service/
  app/
    api/
    models/
    schemas/
    services/ (razorpay_client, stripe_client, invoicing)
    webhooks/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Isolate this service in its own VPC/network segment for PCI-DSS compliance
- Add support for additional regional gateways (PayPal, local UPI apps) behind a gateway-adapter interface
- Move to double-entry ledger accounting model as transaction volume/complexity grows

---

# 14. Advertisement Service

## Purpose
Manages paid/promotional placements shown across the app (banners, sponsored profiles, third-party ads).

## Responsibilities
- Ad campaign CRUD, targeting rules, scheduling
- Ad-slot serving with impression/click tracking
- Advertiser-facing reporting

## Business Features
- Homepage banner ads
- Sponsored/boosted profile placement
- Third-party ad network integration (e.g., AdMob) for free-tier users

## APIs Owned
- `POST /ads/campaigns`, `GET /ads/campaigns/{id}`
- `GET /ads/serve` (slot + targeting context → ad payload)
- `POST /ads/{id}/impression`, `POST /ads/{id}/click`
- `GET /ads/campaigns/{id}/report`

## Database Tables
- `ad_campaigns` (id, advertiser_id, name, targeting_json, budget, start_date, end_date, status)
- `ad_creatives` (id, campaign_id, media_ref, headline, cta_url)
- `ad_events` (id, campaign_id, user_id, event_type, timestamp)

## Events Published
- `advertisement.impression.recorded`
- `advertisement.click.recorded`

## Events Consumed
- `subscription.plan.changed` (suppress ads for premium users)

## External Dependencies
- Media Service (creative assets)
- Third-party ad network SDKs (mobile clients call directly; backend tracks server-side events)

## Authentication Required
- JWT required for serving personalized ads (targeting); campaign management requires Admin/Advertiser role

## Cache Usage
- Redis: active-campaign cache, frequency-capping counters per user

## Storage Usage
- Ad creative assets via File Storage/Media Service

## Search Usage
- None

## Background Jobs
- Budget-spend tracking, auto-pause campaign on budget exhaustion

## Scheduled Jobs
- Daily campaign performance rollup
- Campaign start/end activation sweep

## Environment Variables
```
DATABASE_URL
REDIS_URL
MEDIA_SERVICE_URL
SUBSCRIPTION_SERVICE_URL
```

## Folder Structure
```
advertisement-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Add real-time bidding integration if opening to external ad exchanges
- Separate reporting into an analytics-backed read model for large advertiser dashboards

---

# 15. CMS Service

## Purpose
Manages editable, non-transactional content: banners, blog posts, FAQ, legal pages.

## Responsibilities
- Content CRUD with draft/publish workflow
- Versioning and scheduled publishing
- Multi-language content support

## Business Features
- Homepage banners/carousel
- Blog/success-stories section
- FAQ management
- Privacy Policy / Terms of Service pages
- Localized content per region

## APIs Owned
- `GET /cms/banners`
- `GET /cms/blogs`, `GET /cms/blogs/{slug}`
- `GET /cms/faq`
- `GET /cms/pages/{slug}` (privacy policy, terms, etc.)
- `POST/PATCH /cms/*` (admin-only content management)

## Database Tables
- `content_items` (id, type, slug, title, body, status, locale, published_at)
- `content_versions` (id, content_id, version_no, body_snapshot, edited_by)
- `banners` (id, image_ref, link_url, position, active_from, active_to)

## Events Published
- `cms.content.published`

## Events Consumed
- None (largely self-contained)

## External Dependencies
- Media Service (banner images, blog images)

## Authentication Required
- Public GET endpoints; Admin JWT required for write endpoints

## Cache Usage
- Redis: published-content cache (aggressive TTL, invalidated on publish event) — this is a read-heavy, cache-first service

## Storage Usage
- Media assets via Media/File Storage Service

## Search Usage
- Optional: blog full-text search via Elasticsearch

## Background Jobs
- Cache invalidation on content publish

## Scheduled Jobs
- Scheduled-publish sweep (content with `publish_at` in the past goes live)

## Environment Variables
```
DATABASE_URL
REDIS_URL
MEDIA_SERVICE_URL
DEFAULT_LOCALE
```

## Folder Structure
```
cms-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Consider headless-CMS product (Strapi/Contentful) instead of custom build if content complexity grows
- Add CDN edge-caching for all public CMS responses

---

# 16. Report & Block Service

## Purpose
Lets users report abusive profiles/content and block unwanted contact.

## Responsibilities
- Report intake and categorization
- Block-list management, enforcement hooks for other services
- Escalation to Moderation Service for review

## Business Features
- Report a profile/message/photo
- Block a user (mutual invisibility)
- View/manage blocked list
- Report status tracking

## APIs Owned
- `POST /reports`
- `GET /reports/{userId}/submitted`
- `POST /blocks`, `DELETE /blocks/{id}`
- `GET /blocks/{userId}`

## Database Tables
- `reports` (id, reporter_id, reported_id, category, reason, status, created_at)
- `blocks` (id, blocker_id, blocked_id, created_at)

## Events Published
- `report.submitted`
- `report.user.blocked`
- `report.user.suspended` (on admin action escalation)

## Events Consumed
- `moderation.report.reviewed` (update report status)

## External Dependencies
- Moderation Service (review queue)
- User Service (block enforcement lookups)

## Authentication Required
- JWT required for all endpoints

## Cache Usage
- Redis: block-pair cache for fast mutual-visibility checks (`block:{userA}:{userB}`), consumed heavily by Search/Chat/Interest services

## Storage Usage
- Evidence attachments (screenshots) via File Storage Service

## Search Usage
- None

## Background Jobs
- Fan-out block event to Search/Chat/Interest/Recommendation for immediate exclusion

## Scheduled Jobs
- None

## Environment Variables
```
DATABASE_URL
REDIS_URL
MODERATION_SERVICE_URL
```

## Folder Structure
```
report-block-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Add automatic repeat-offender detection (N reports within window → auto-flag for priority review)
- Evaluate merging into Moderation Service if report volume stays low; keep separate once volume/logic justifies isolation

---

# 17. Moderation Service

## Purpose
Reviews user-generated content (photos, text, documents) for policy violations, combining AI screening with human review.

## Responsibilities
- AI-based image/text moderation (nudity, violence, spam, fake ID detection)
- Human review queue and decisioning
- Policy-violation action orchestration (warn, suspend, ban)

## Business Features
- Auto-flag inappropriate photos before they go live
- Manual review dashboard for admins/moderators
- Content-strike history per user

## APIs Owned
- `POST /moderation/review-queue`
- `GET /moderation/queue` (admin)
- `POST /moderation/{id}/decision`
- `GET /moderation/{userId}/strikes`

## Database Tables
- `moderation_queue` (id, content_type, content_ref, submitted_by, ai_score, status)
- `moderation_decisions` (id, queue_id, reviewer_id, decision, notes, timestamp)
- `user_strikes` (user_id, strike_count, last_strike_at)

## Events Published
- `moderation.photo.reviewed`
- `moderation.document.flagged`
- `moderation.report.reviewed`
- `moderation.user.strike_issued`

## Events Consumed
- `media.photo.uploaded` (auto-enqueue for AI screening)
- `report.submitted` (enqueue for human review)
- `verification.submitted` (enqueue KYC doc for AI pre-screen)

## External Dependencies
- AI moderation API (e.g., vision model for image classification, text-toxicity model)
- Media Service, Verification Service, Report & Block Service

## Authentication Required
- Internal service calls use service tokens; Admin/Moderator JWT role required for review dashboard

## Cache Usage
- Redis: moderation-queue depth counters, AI-score cache to avoid re-scoring identical assets

## Storage Usage
- Reads media via Media/File Storage Service references (no independent binary storage)

## Search Usage
- None

## Background Jobs
- AI screening worker (consumes upload events, calls AI model, writes score)
- Auto-decision worker for high-confidence AI scores (below/above threshold auto-approve/auto-reject)

## Scheduled Jobs
- SLA escalation sweep (items in queue > 24h escalated to senior moderator)

## Environment Variables
```
DATABASE_URL
REDIS_URL
AI_MODERATION_API_URL / AI_MODERATION_API_KEY
MEDIA_SERVICE_URL
AUTO_APPROVE_THRESHOLD / AUTO_REJECT_THRESHOLD
```

## Folder Structure
```
moderation-service/
  app/
    api/
    models/
    schemas/
    services/ (ai_client, decision_engine)
    consumers/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Train in-house moderation models on platform-specific data over time to reduce third-party API cost/latency
- Add multi-reviewer consensus workflow for borderline cases

---

# 18. Support Ticket Service

## Purpose
Manages user support requests and their resolution lifecycle.

## Responsibilities
- Ticket creation, categorization, assignment
- Threaded conversation per ticket
- SLA tracking and escalation

## Business Features
- Raise a support ticket (account, payment, technical issues)
- Track ticket status
- Chat-style thread with support agent
- Rate support experience post-resolution

## APIs Owned
- `POST /tickets`
- `GET /tickets/{userId}`
- `POST /tickets/{id}/messages`
- `PATCH /tickets/{id}/status` (agent)
- `POST /tickets/{id}/rating`

## Database Tables
- `tickets` (id, user_id, category, subject, status, priority, assigned_agent_id, created_at)
- `ticket_messages` (id, ticket_id, sender_id, body, created_at)
- `ticket_ratings` (ticket_id, score, feedback)

## Events Published
- `support.ticket.created`
- `support.ticket.resolved`

## Events Consumed
- `payment.failed` (auto-suggest ticket creation)

## External Dependencies
- User Service (requester context)
- Notification Service (agent reply alerts)

## Authentication Required
- JWT required for user endpoints; Agent/Admin role for assignment and status changes

## Cache Usage
- Redis: open-ticket-count per agent (for load-balanced assignment)

## Storage Usage
- Attachment uploads via File Storage Service

## Search Usage
- Optional: ticket full-text search (Elasticsearch) for agent dashboard

## Background Jobs
- Auto-assignment worker (round-robin/least-loaded agent)

## Scheduled Jobs
- SLA breach detection and escalation sweep
- Auto-close resolved tickets with no reply after N days

## Environment Variables
```
DATABASE_URL
REDIS_URL
NOTIFICATION_SERVICE_URL
FILE_STORAGE_SERVICE_URL
SLA_HOURS_DEFAULT
```

## Folder Structure
```
support-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Integrate a knowledge-base/self-serve deflection layer before ticket creation
- Evaluate third-party helpdesk (Zendesk/Freshdesk) integration vs continued in-house build

---

# 19. Analytics Service

## Purpose
Aggregates platform-wide behavioral and business metrics for internal decision-making.

## Responsibilities
- Event ingestion from all services (via Kafka)
- Metric computation (DAU/MAU, conversion funnels, churn, revenue)
- Dashboard/report APIs for Admin Service

## Business Features
- User growth & engagement dashboards
- Revenue/subscription analytics
- Funnel analysis (signup → profile complete → subscription)
- Cohort retention reports

## APIs Owned
- `GET /analytics/dashboard/summary`
- `GET /analytics/funnels/{name}`
- `GET /analytics/cohorts`
- `POST /analytics/events` (internal ingestion, if not purely Kafka-driven)

## Database Tables
- `raw_events` (id, event_type, payload_json, occurred_at) — often in a columnar/OLAP store (e.g., ClickHouse) rather than plain Postgres
- `metric_snapshots` (id, metric_name, dimension, value, period)
- `funnel_definitions` (id, name, steps_json)

## Events Published
- `analytics.report.generated`

## Events Consumed
- All domain events, broadly, via Kafka topic subscription (`user.*`, `interest.*`, `payment.*`, `subscription.*`, `chat.*`, etc.) — this service is the platform's event sink

## External Dependencies
- Kafka cluster (primary ingestion path)
- Admin Service (dashboard consumer)

## Authentication Required
- Admin/internal JWT role required for all query endpoints; ingestion authenticated via service tokens

## Cache Usage
- Redis: precomputed dashboard-summary cache (refreshed on schedule)

## Storage Usage
- Long-term raw-event archive in File Storage Service (cold storage/data lake)

## Search Usage
- Not typically Elasticsearch-backed (uses OLAP store); may expose ad-hoc log search via Loki for ops use

## Background Jobs
- Stream-processing consumer (aggregation pipelines, e.g., via a stream processor or scheduled batch jobs)

## Scheduled Jobs
- Nightly ETL/rollup jobs (daily/weekly/monthly metric snapshots)
- Cohort retention recomputation

## Environment Variables
```
KAFKA_BROKERS
ANALYTICS_DB_URL (OLAP store)
REDIS_URL
FILE_STORAGE_SERVICE_URL
```

## Folder Structure
```
analytics-service/
  app/
    api/
    ingestion/ (kafka consumers)
    pipelines/ (aggregation jobs)
    schemas/
  Dockerfile
```

## Future Scalability Notes
- Migrate to a dedicated OLAP warehouse (ClickHouse/BigQuery/Snowflake) as event volume scales past what Postgres can efficiently aggregate
- Add real-time streaming dashboards (Kafka Streams/Flink) for operational metrics

---

# 20. Admin Service

## Purpose
Backend for the internal admin panel — a control surface over all other services, not a domain owner itself.

## Responsibilities
- Aggregate/proxy admin actions across services (user management, content moderation oversight, financial oversight)
- Role-based access control for internal staff
- Admin activity surfacing (delegates persistence of the actual audit trail to Audit Service)

## Business Features
- User account management (suspend/reactivate)
- Verification/moderation review dashboards (proxied)
- Revenue and subscription oversight (proxied from Analytics/Payment)
- Staff role & permission management

## APIs Owned
- `GET /admin/users`, `PATCH /admin/users/{id}/status`
- `GET /admin/dashboard`
- `POST /admin/staff`, `PATCH /admin/staff/{id}/roles`
- (Most domain actions are thin proxies to owning services with admin-context headers)

## Database Tables
- `admin_users` (id, identity_id, role, permissions_json)
- `admin_roles` (id, name, permission_set_json)

## Events Published
- `admin.user.deactivated`
- `admin.staff.role_changed`

## Events Consumed
- None required (mostly a synchronous orchestrator/BFF for staff-facing UI)

## External Dependencies
- Nearly every other service (User, Verification, Moderation, Payment, Subscription, Analytics, Report & Block, CMS, Support) via REST

## Authentication Required
- JWT required with Admin/Staff role claims; fine-grained permission checks per action

## Cache Usage
- Redis: staff-permission cache

## Storage Usage
- None directly

## Search Usage
- None directly (delegates to Search/Analytics)

## Background Jobs
- None

## Scheduled Jobs
- None

## Environment Variables
```
DATABASE_URL
REDIS_URL
USER_SERVICE_URL / VERIFICATION_SERVICE_URL / MODERATION_SERVICE_URL
PAYMENT_SERVICE_URL / SUBSCRIPTION_SERVICE_URL / ANALYTICS_SERVICE_URL
```

## Folder Structure
```
admin-service/
  app/
    api/
    models/ (admin_users, roles only)
    schemas/
    services/ (proxy_clients)
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Keep this service intentionally thin (BFF pattern) — resist the urge to duplicate domain logic here
- Consider a dedicated admin-only GraphQL gateway for flexible dashboard composition

---

# 21. Audit Service

## Purpose
Immutable, tamper-evident record of sensitive actions across the platform for compliance and forensics.

## Responsibilities
- Ingest audit events from all services
- Immutable append-only storage
- Query/export for compliance investigations

## Business Features
- Who changed what, when (admin actions, data access to sensitive fields)
- Compliance export (GDPR/data-request support)
- Security-incident forensic trail

## APIs Owned
- `POST /audit/events` (internal ingestion)
- `GET /audit/events?entity=&actor=&range=`
- `GET /audit/export`

## Database Tables
- `audit_log` (id, actor_id, actor_type, action, entity_type, entity_id, before_json, after_json, ip, timestamp) — append-only, no updates/deletes permitted at the application layer

## Events Published
- None (terminal consumer)

## Events Consumed
- `admin.*` (all admin actions)
- `identity.user.login_succeeded` / `login_failed`
- `verification.*`, `moderation.*`, `payment.refunded`, `report.user.suspended` — any state-changing sensitive action platform-wide

## External Dependencies
- None outbound — pure event sink + query API

## Authentication Required
- Internal service tokens for ingestion; Admin/Compliance role required for query/export endpoints

## Cache Usage
- None (accuracy over speed; no caching of audit truth)

## Storage Usage
- Long-term archive/export files via File Storage Service

## Search Usage
- Elasticsearch index for fast actor/entity/timerange audit queries at scale

## Background Jobs
- Kafka consumer for audit-event ingestion

## Scheduled Jobs
- Periodic archival of records older than the hot-retention window to cold storage

## Environment Variables
```
DATABASE_URL
ELASTICSEARCH_URL
KAFKA_BROKERS
FILE_STORAGE_SERVICE_URL
RETENTION_DAYS_HOT
```

## Folder Structure
```
audit-service/
  app/
    api/
    models/
    schemas/
    ingestion/ (kafka consumers)
  Dockerfile
```

## Future Scalability Notes
- Consider write-once storage backend (e.g., object-lock enabled buckets) for regulatory-grade immutability
- Add cryptographic hash-chaining between log entries for tamper detection

---

# 22. Location Service

## Purpose
Canonical geo-data provider: country/state/city hierarchies, geocoding, distance calculations.

## Responsibilities
- Serve normalized location lookups/autocomplete
- Reverse geocode coordinates to place names
- Distance/proximity calculations for nearby-profile features

## Business Features
- Location autocomplete during profile creation
- "Profiles near me" support data
- City/state/country-based search filters

## APIs Owned
- `GET /locations/countries`, `GET /locations/states`, `GET /locations/cities`
- `GET /locations/autocomplete`
- `GET /locations/distance?from=&to=`
- `POST /locations/reverse-geocode`

## Database Tables
- `countries`, `states`, `cities` (id, name, parent_id, lat, lng)
- `user_locations` (user_id, city_id, lat, lng, updated_at) — cached last-known location per user

## Events Published
- `location.user.updated`

## Events Consumed
- `user.profile.updated` (sync location field changes)

## External Dependencies
- Third-party geocoding API (Google Maps/Mapbox) as fallback for addresses outside seeded data

## Authentication Required
- JWT required for user-location updates; reference-data (countries/states/cities) endpoints are public/read-only

## Cache Usage
- Redis: heavily cached reference-data (country/state/city lists rarely change) — near-100% cache-hit target

## Storage Usage
- None

## Search Usage
- Optional: Elasticsearch for fuzzy city-name autocomplete at scale

## Background Jobs
- None

## Scheduled Jobs
- Periodic sync with authoritative geo-data source (if using a licensed dataset)

## Environment Variables
```
DATABASE_URL
REDIS_URL
GEOCODING_API_KEY
```

## Folder Structure
```
location-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- This is a near-static reference-data service — strong candidate for edge/CDN caching of its read endpoints
- Add PostGIS for advanced geo-radius queries as "nearby profiles" sophistication grows

---

# 23. Activity Service

## Purpose
Tracks user presence and behavioral activity signals shown across the app.

## Responsibilities
- Login history logging
- Last-seen/online-status tracking
- Recent-activity feed (profile views, etc.)

## Business Features
- "Last seen 2 hours ago" indicator
- "Who viewed my profile"
- Login history/security page ("new device login" awareness)

## APIs Owned
- `POST /activity/heartbeat`
- `GET /activity/{userId}/last-seen`
- `GET /activity/{userId}/login-history`
- `POST /activity/profile-view`
- `GET /activity/{userId}/profile-viewers`

## Database Tables
- `login_history` (id, user_id, ip, device, location, timestamp)
- `presence` (user_id, status, last_seen_at)
- `profile_views` (id, viewer_id, viewed_id, timestamp)

## Events Published
- `activity.profile.viewed`
- `activity.user.online`, `activity.user.offline`

## Events Consumed
- `identity.user.login_succeeded` (record login history)

## External Dependencies
- WebSocket Service (real-time presence updates)

## Authentication Required
- JWT required for all endpoints; profile-viewer visibility gated by subscription entitlement

## Cache Usage
- Redis: real-time presence state (`presence:{userId}`), last-seen timestamp — this is the primary store for hot presence data (Postgres holds durable history only)

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Presence-expiry worker (mark offline after heartbeat timeout)

## Scheduled Jobs
- Nightly archival of old profile-view records

## Environment Variables
```
DATABASE_URL
REDIS_URL
WEBSOCKET_SERVICE_URL
PRESENCE_TIMEOUT_SECONDS
```

## Folder Structure
```
activity-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Move presence entirely to an in-memory/Redis-only model with periodic Postgres flush for durability, given its write-heavy nature
- Add anomaly detection on login-history for suspicious-login alerts (feed into Report/Audit)

---

# 24. WebSocket Service

## Purpose
Manages persistent real-time connections and message fan-out for chat, presence, and live notifications.

## Responsibilities
- WebSocket connection lifecycle (connect, auth, disconnect)
- Real-time message/event delivery to connected clients
- Presence broadcast, typing-indicator relay

## Business Features
- Real-time chat delivery
- Typing indicators
- Live "online now" presence
- Real-time in-app notification push

## APIs Owned
- `WS /ws/connect` (upgrade endpoint, JWT-authenticated on handshake)
- `POST /ws/broadcast` (internal, service-to-service publish)
- `GET /ws/connections/{userId}/status` (internal)

## Database Tables
- None (stateless relay) — connection registry held in Redis, not durable DB

## Events Published
- `websocket.connection.established`
- `websocket.connection.closed`

## Events Consumed
- `chat.message.sent` (push to recipient if connected)
- `activity.user.online` / `offline`
- `notification.sent` (real-time in-app push)

## External Dependencies
- Redis (pub/sub backbone for multi-instance fan-out)
- Chat Service, Notification Service, Activity Service (event sources)

## Authentication Required
- JWT required at WebSocket handshake; connection rejected on invalid/expired token

## Cache Usage
- Redis: connection registry (`ws:conn:{userId} → instanceId`), pub/sub channels for cross-instance message routing

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Stale-connection reaper (cleans registry on ungraceful disconnects)

## Scheduled Jobs
- None

## Environment Variables
```
REDIS_URL
JWT_PUBLIC_KEY_URL
WS_PORT
HEARTBEAT_INTERVAL_SECONDS
```

## Folder Structure
```
websocket-service/
  app/
    ws/ (connection_manager, handlers)
    consumers/ (subscribes to RabbitMQ/Kafka for fan-out)
    core/
  Dockerfile
```

## Future Scalability Notes
- Horizontally scale via Redis pub/sub or a dedicated message broker (NATS) for cross-instance delivery
- Consider managed real-time infra (Pusher/Ably/AWS IoT) if self-hosting WebSocket fleet becomes an operational burden

---

# 25. File Storage Service

## Purpose
Thin abstraction over the object storage backend (MinIO/S3) — the only service that talks to the storage bucket directly.

## Responsibilities
- Pre-signed upload/download URL issuance
- Bucket/path convention enforcement per owning service
- Storage lifecycle policies (expiry, tiering)

## Business Features
- (Infrastructure service — no direct end-user-facing business feature; underpins Media, Verification, Payment, CMS, Support)

## APIs Owned
- `POST /storage/presign-upload`
- `GET /storage/presign-download/{key}`
- `DELETE /storage/{key}`
- `GET /storage/{key}/metadata`

## Database Tables
- `storage_objects` (key, owner_service, content_type, size_bytes, created_at) — metadata ledger only; binaries live in MinIO/S3, not the DB

## Events Published
- `storage.object.uploaded`
- `storage.object.deleted`

## Events Consumed
- None required (called synchronously by owning services)

## External Dependencies
- MinIO/S3-compatible object store
- Optional CDN in front of public buckets

## Authentication Required
- Internal service-to-service auth only — not called directly by end-user clients (clients use pre-signed URLs issued through owning services)

## Cache Usage
- Redis: pre-signed URL cache to avoid re-signing on repeated reads within TTL

## Storage Usage
- This service **is** the storage layer for the whole platform

## Search Usage
- None

## Background Jobs
- None

## Scheduled Jobs
- Lifecycle sweep: expire temp/orphaned uploads, tier cold objects to archive storage class

## Environment Variables
```
S3_ENDPOINT / S3_ACCESS_KEY / S3_SECRET_KEY
S3_BUCKET_MEDIA / S3_BUCKET_DOCUMENTS / S3_BUCKET_INVOICES
PRESIGN_URL_TTL_SECONDS
REDIS_URL
```

## Folder Structure
```
file-storage-service/
  app/
    api/
    services/ (s3_client, presigner)
    models/
  Dockerfile
```

## Future Scalability Notes
- Introduce per-service bucket isolation with least-privilege IAM policies
- Add multi-region replication for disaster recovery as platform scales geographically

---

# 26. Email Service

## Purpose
Dedicated dispatcher for all outbound email, decoupled from business logic that triggers it.

## Responsibilities
- Template rendering and email dispatch via provider (SES/SendGrid/Postmark)
- Bounce/complaint webhook handling
- Delivery status tracking

## Business Features
- Verification/welcome emails
- Password reset emails
- Transactional emails (invoice, subscription reminders)
- Marketing/digest emails

## APIs Owned
- `POST /email/send`
- `POST /email/webhook/bounce`
- `GET /email/{id}/status`

## Database Tables
- `email_log` (id, to_address, template, status, provider_ref, sent_at)
- `suppression_list` (email, reason, added_at)

## Events Published
- `email.sent`
- `email.bounced`

## Events Consumed
- `notification.sent` (where channel = email)

## External Dependencies
- Email provider API (SES/SendGrid/Postmark)

## Authentication Required
- Internal service-to-service auth only (called by Notification Service, not exposed to clients)

## Cache Usage
- Redis: suppression-list cache for fast pre-send checks

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Dispatch queue worker (RabbitMQ-consumed, rate-limited to provider quota)

## Scheduled Jobs
- None

## Environment Variables
```
DATABASE_URL
REDIS_URL
EMAIL_PROVIDER_API_KEY
EMAIL_FROM_ADDRESS
RABBITMQ_URL
```

## Folder Structure
```
email-service/
  app/
    api/
    services/ (provider_client, template_renderer)
    consumers/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Add multi-provider failover (primary/secondary ESP) for deliverability resilience
- Track domain reputation metrics and integrate with a dedicated deliverability monitoring tool

---

# 27. SMS Service

## Purpose
Dedicated dispatcher for outbound SMS (OTP, transactional alerts).

## Responsibilities
- SMS dispatch via provider (Twilio/MSG91/etc.)
- Delivery-receipt handling
- Country/carrier routing rules

## Business Features
- OTP delivery
- Critical account alerts via SMS
- Low-connectivity-region fallback channel

## APIs Owned
- `POST /sms/send`
- `POST /sms/webhook/delivery-status`
- `GET /sms/{id}/status`

## Database Tables
- `sms_log` (id, to_number, message, status, provider_ref, sent_at)

## Events Published
- `sms.sent`
- `sms.failed`

## Events Consumed
- `identity.otp.requested`, `notification.sent` (where channel = sms)

## External Dependencies
- SMS provider API (Twilio/MSG91/etc.)

## Authentication Required
- Internal service-to-service auth only

## Cache Usage
- Redis: per-number rate-limiting to prevent OTP-spam abuse

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Dispatch queue worker (RabbitMQ-consumed)

## Scheduled Jobs
- None

## Environment Variables
```
DATABASE_URL
REDIS_URL
SMS_PROVIDER_API_KEY
SMS_SENDER_ID
RABBITMQ_URL
```

## Folder Structure
```
sms-service/
  app/
    api/
    services/ (provider_client)
    consumers/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Add multi-provider routing by destination country for cost/deliverability optimization
- Integrate DLT/regulatory compliance checks for regulated markets (e.g., India TRAI DLT)

---

# 28. WhatsApp Service

## Purpose
Dedicated dispatcher for WhatsApp Business API messaging.

## Responsibilities
- Template-message dispatch via WhatsApp Business API
- Session-message handling within the 24h customer-service window
- Opt-in/opt-out management

## Business Features
- Match/interest alerts via WhatsApp
- Support conversation via WhatsApp
- Subscription/payment reminders

## APIs Owned
- `POST /whatsapp/send`
- `POST /whatsapp/webhook`
- `GET /whatsapp/{id}/status`

## Database Tables
- `whatsapp_log` (id, to_number, template, status, provider_ref, sent_at)
- `whatsapp_opt_in` (user_id, opted_in, updated_at)

## Events Published
- `whatsapp.sent`
- `whatsapp.failed`

## Events Consumed
- `notification.sent` (where channel = whatsapp)

## External Dependencies
- WhatsApp Business API (Meta Cloud API or BSP like Gupshup/Twilio)

## Authentication Required
- Internal service-to-service auth only

## Cache Usage
- Redis: opt-in status cache, per-number send-rate limiting

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Dispatch queue worker

## Scheduled Jobs
- None

## Environment Variables
```
DATABASE_URL
REDIS_URL
WHATSAPP_API_TOKEN
WHATSAPP_PHONE_NUMBER_ID
RABBITMQ_URL
```

## Folder Structure
```
whatsapp-service/
  app/
    api/
    services/ (provider_client)
    consumers/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Add template-approval workflow tracking (Meta requires pre-approved templates)
- Support rich media messages (images, quick-reply buttons) as engagement features grow

---

# 29. Scheduler Service

## Purpose
Centralized cron/scheduling authority — no other service self-schedules; they register jobs here.

## Responsibilities
- Cron-style and one-off job scheduling
- Reliable trigger dispatch (publishes an event/calls a webhook at the scheduled time)
- Job execution tracking, retries, missed-run alerting

## Business Features
- (Infrastructure service — enables features like daily digests, expiry sweeps, renewal reminders across other services)

## APIs Owned
- `POST /scheduler/jobs` (register a job: cron expression + target)
- `GET /scheduler/jobs/{id}`
- `PATCH /scheduler/jobs/{id}/pause`, `/resume`
- `GET /scheduler/jobs/{id}/history`

## Database Tables
- `scheduled_jobs` (id, name, cron_expr, target_type [event/webhook], target_ref, owner_service, enabled)
- `job_runs` (id, job_id, status, started_at, finished_at, error)

## Events Published
- `scheduler.job.triggered`
- `scheduler.job.failed`

## Events Consumed
- None (it is the trigger source, not a downstream consumer)

## External Dependencies
- Target services' webhook endpoints or event-bus topics for job execution

## Authentication Required
- Internal service-to-service auth for job registration; Admin role for manual trigger/pause

## Cache Usage
- Redis: distributed lock to prevent duplicate triggers across multiple scheduler instances

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Core dispatch loop (polls due jobs, triggers targets)

## Scheduled Jobs
- This service **is** the scheduling engine for every other service's scheduled/cron needs listed throughout this document

## Environment Variables
```
DATABASE_URL
REDIS_URL
RABBITMQ_URL
LOCK_TTL_SECONDS
```

## Folder Structure
```
scheduler-service/
  app/
    api/
    core/ (dispatch_loop, locking)
    models/
    schemas/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Move to a dedicated workflow engine (Temporal/Airflow) if job complexity grows beyond simple cron+webhook
- Add job-dependency graphs for multi-step scheduled workflows

---

# 30. Common Configuration Service

## Purpose
Centralized, dynamic application configuration and feature flags shared across all services.

## Responsibilities
- Key-value configuration store per service/environment
- Feature-flag evaluation (with targeting rules)
- Config-change propagation

## Business Features
- (Infrastructure service — enables features like A/B tests, gradual rollouts, per-region toggles across the platform)

## APIs Owned
- `GET /config/{service}`
- `PATCH /config/{service}/{key}` (admin)
- `GET /flags/{flagKey}/evaluate?userId=`
- `POST /flags` (admin)

## Database Tables
- `config_entries` (id, service, key, value, environment, updated_at)
- `feature_flags` (id, key, enabled, targeting_rules_json)

## Events Published
- `config.updated`
- `feature_flag.changed`

## Events Consumed
- None

## External Dependencies
- None (foundational service other services depend on, not the reverse)

## Authentication Required
- Internal service-to-service auth for reads; Admin role required for writes

## Cache Usage
- Redis: config/flag cache with pub/sub invalidation on change (every service caches its own config locally + subscribes to invalidation)

## Storage Usage
- None

## Search Usage
- None

## Background Jobs
- Change-notification fan-out (publishes `config.updated` to all subscribing services)

## Scheduled Jobs
- None

## Environment Variables
```
DATABASE_URL
REDIS_URL
RABBITMQ_URL
```

## Folder Structure
```
common-configuration-service/
  app/
    api/
    models/
    schemas/
    services/
  alembic/
  Dockerfile
```

## Future Scalability Notes
- Consider etcd/Consul for config storage if consistency/watch semantics become critical
- Add config-change audit trail (feeds Audit Service) once write frequency grows

---

# Service Communication Matrix

Legend: **R** = REST (sync), **Q** = Message Queue/Event (async, RabbitMQ/Kafka), **W** = WebSocket, **E** = Event only (fire-and-forget)

| Service A | ↓ Calls ↓ | Service B | Protocol |
|---|---|---|---|
| Gateway | → | All services | R |
| Identity | → | SMS Service, Email Service | Q |
| User | → | Location Service | R |
| User | → | Media Service | R |
| User | → | Search Service (index update) | Q |
| Partner Preference | → | User Service | R |
| Partner Preference | → | Location Service | R |
| Verification | → | Media Service | R |
| Verification | → | Moderation Service | Q |
| Media | → | File Storage Service | R |
| Media | → | Moderation Service | Q |
| Search | → | User Service | R |
| Search | ← | User/Verification/Report Services (index sync) | Q |
| Recommendation | → | Search Service | R |
| Recommendation | → | Location Service | R |
| Recommendation | ← | Interest/Activity Services (signals) | Q |
| Interest | → | Subscription Service | R |
| Interest | → | Chat Service (mutual match) | Q |
| Chat | → | WebSocket Service | R/W |
| Chat | → | Media Service | R |
| Chat | → | Notification Service | Q |
| Notification | → | Email/SMS/WhatsApp Services | Q |
| Notification | ← | (nearly) all domain services | Q |
| Subscription | ← | Payment Service | Q |
| Subscription | → | Interest/Search/Chat (entitlement reads) | R |
| Payment | → | File Storage Service | R |
| Payment | → | Subscription Service | Q |
| Advertisement | → | Media Service | R |
| Advertisement | ← | Subscription Service (ad suppression) | Q |
| CMS | → | Media Service | R |
| Report & Block | → | Moderation Service | Q |
| Report & Block | → | Search/Chat/Interest (block enforcement) | Q |
| Moderation | ← | Media/Verification/Report Services | Q |
| Moderation | → | User Service (strike/suspend) | Q |
| Support | → | Notification Service | Q |
| Support | → | File Storage Service | R |
| Analytics | ← | All services (event stream) | Q (Kafka) |
| Admin | → | User/Verification/Moderation/Payment/Subscription/Analytics/Report/CMS | R |
| Audit | ← | Admin, Identity, Verification, Moderation, Payment, Report (sensitive actions) | Q |
| Location | ← | User, Search, Recommendation, Activity | R |
| Activity | → | WebSocket Service | R |
| Activity | ← | Identity Service (login events) | Q |
| WebSocket | ← | Chat, Notification, Activity | Q/W |
| File Storage | ← | Media, Verification, Payment, CMS, Support | R |
| Email/SMS/WhatsApp | ← | Notification Service | Q |
| Scheduler | → | Subscription, Interest, Search, CMS, Support, Analytics (triggers) | Q/Webhook |
| Common Configuration | ← | All services (config/flag reads) | R + Q (invalidation) |

---

# Event Flow

Representative end-to-end flow — **new user registration through first match notification**:

```
User Registered  (Identity Service)
     ↓ event: identity.user.registered
Profile Created  (User Service creates profile shell)
     ↓ event: user.profile.created
Preferences Seeded  (Partner Preference Service seeds defaults)
     ↓ user completes profile + uploads photo
Photo Uploaded → Moderation Queued  (Media Service → Moderation Service)
     ↓ event: moderation.photo.reviewed (approved)
Profile Indexed  (Search Service indexes profile document)
Verification Started  (user submits KYC → Verification Service)
     ↓ event: verification.profile.verified
Profile Badge Updated  (User Service updates verified flag)
     ↓ event: user.profile.updated
Recommendation Batch Generated  (Recommendation Service computes matches)
     ↓ event: recommendation.batch.generated
Interest Sent by Another User  (Interest Service)
     ↓ event: interest.sent
Notification Sent  (Notification Service → Push/Email/WhatsApp)
     ↓ (if mutual) event: interest.mutual_match
Conversation Auto-Created  (Chat Service)
     ↓ event: chat.conversation.started
Analytics Updated  (Analytics Service ingests every event above via Kafka)
Audit Logged  (Audit Service records verification + admin-relevant steps)
```

Every arrow above is an **asynchronous event**, not a synchronous call chain — no service blocks waiting on the next step; each downstream service reacts independently to the event it cares about.

---

# Database Ownership

**Rule: one database (or dedicated schema, physically isolated) per service. No service is granted credentials to another service's database. All cross-service data access is via API or event-driven read models.**

| Service | Database | Notes |
|---|---|---|
| Gateway | — (stateless) | Config in Redis/etcd |
| Identity | `identity_db` (Postgres) | Contains credentials — highest access restriction |
| User | `user_db` (Postgres) | |
| Partner Preference | `preference_db` (Postgres) | |
| Verification | `verification_db` (Postgres) | |
| Media | `media_db` (Postgres) + MinIO bucket refs | |
| Search | Elasticsearch (`profiles` index) + `search_db` (Postgres, saved searches only) | No independent source-of-truth for profile data |
| Recommendation | `recommendation_db` (Postgres) | Model artifacts in File Storage |
| Interest | `interest_db` (Postgres) | |
| Chat | `chat_db` (Postgres) + optional ES message index | |
| Notification | `notification_db` (Postgres) | |
| Subscription | `subscription_db` (Postgres) | |
| Payment | `payment_db` (Postgres) | Isolated network segment (PCI scope) |
| Advertisement | `ads_db` (Postgres) | |
| CMS | `cms_db` (Postgres) | |
| Report & Block | `report_db` (Postgres) | |
| Moderation | `moderation_db` (Postgres) | |
| Support | `support_db` (Postgres) | |
| Analytics | `analytics_db` (OLAP — ClickHouse/BigQuery recommended) | Not transactional Postgres |
| Admin | `admin_db` (Postgres) | Staff/roles only — no domain data |
| Audit | `audit_db` (Postgres, append-only) + ES index | Write-once semantics enforced at app layer |
| Location | `location_db` (Postgres) | Near-static reference data |
| Activity | `activity_db` (Postgres) + Redis (hot presence) | |
| WebSocket | — (stateless) | Connection registry in Redis only |
| File Storage | `storage_meta_db` (Postgres) + MinIO/S3 | Binaries never in Postgres |
| Email | `email_db` (Postgres) | |
| SMS | `sms_db` (Postgres) | |
| WhatsApp | `whatsapp_db` (Postgres) | |
| Scheduler | `scheduler_db` (Postgres) | |
| Common Configuration | `config_db` (Postgres) | |

---

# Infrastructure Components

| Component | Role |
|---|---|
| **API Gateway** | Single ingress, routing, auth enforcement, rate limiting |
| **Redis** | Caching, distributed locks, rate-limit counters, presence/session state |
| **RabbitMQ** | Command/task queues, service-to-service async messaging |
| **Kafka (optional)** | High-volume event streaming backbone — primarily for Analytics/Audit ingestion once event volume justifies it; RabbitMQ sufficient at MVP scale |
| **PostgreSQL** | System-of-record relational store, one database per service |
| **MinIO** | S3-compatible object storage for all binaries |
| **Elasticsearch** | Profile search index, optional message/ticket/audit search |
| **Prometheus** | Metrics collection from every service |
| **Grafana** | Dashboards over Prometheus/Loki/Tempo data |
| **Loki** | Centralized log aggregation |
| **OpenTelemetry** | Unified tracing/metrics instrumentation SDK across services |
| **Docker** | Per-service containerization |
| **Docker Compose** | Local development orchestration |
| **Kubernetes** | Production orchestration, scaling, self-healing |
| **GitHub Actions** | CI/CD pipelines per service (build, test, image push, deploy) |
| **Nginx** | Ingress controller / reverse proxy in front of Gateway (TLS termination at edge) |
| **CDN** | Static asset & public-media edge caching (CMS content, thumbnails, banners) |

---

# Repository Structure

```
matrimony-platform/
  gateway/
  identity-service/
  user-service/
  partner-preference-service/
  verification-service/
  media-service/
  search-service/
  recommendation-service/
  interest-service/
  chat-service/
  notification-service/
  subscription-service/
  payment-service/
  advertisement-service/
  cms-service/
  report-block-service/
  moderation-service/
  support-service/
  analytics-service/
  admin-service/
  audit-service/
  location-service/
  activity-service/
  websocket-service/
  file-storage-service/
  email-service/
  sms-service/
  whatsapp-service/
  scheduler-service/
  common-configuration-service/
  common-library/          # shared: auth middleware, event schemas, logging, DTOs
  infrastructure/
    docker/
    kubernetes/
      base/
      overlays/ (dev, staging, prod)
    terraform/ (if IaC-managed cloud infra)
  docs/
    MICROSERVICES_ARCHITECTURE.md   ← this file
    api-specs/ (OpenAPI per service)
    adr/ (architecture decision records)
```

> Note: the earlier 21-item list in the brief omitted several services required by the 30-service scope (report-block, moderation, location, activity, websocket, file-storage, email, sms, whatsapp, common-configuration, and separated verification from a generic "profile-service"). The structure above reconciles both — every one of the 30 named services gets its own top-level folder.

---

# 1. Complete Architecture Summary

The platform is decomposed into **30 single-responsibility microservices** behind one API Gateway, grouped into six functional clusters:

- **Identity & Profile**: Gateway, Identity, User, Partner Preference, Verification, Media, Location
- **Discovery & Engagement**: Search, Recommendation, Interest, Chat, Activity, WebSocket
- **Monetization**: Subscription, Payment, Advertisement
- **Trust & Safety**: Report & Block, Moderation, Audit
- **Platform/Comms**: Notification, Email, SMS, WhatsApp, CMS, Support
- **Operations & Foundation**: Analytics, Admin, Scheduler, Common Configuration, File Storage

Each service owns its data exclusively; all cross-service interaction is either a documented REST call or an asynchronous event — there is no shared database and no service reaches past its own boundary.

# 2. Service Dependency Graph

```
                         ┌────────────┐
                         │  Gateway   │
                         └─────┬──────┘
                               │
        ┌──────────────────────┼───────────────────────┐
        ▼                      ▼                        ▼
   ┌─────────┐           ┌───────────┐            ┌───────────┐
   │Identity │◄──────────┤   User    │───────────►│ Location  │
   └────┬────┘           └─────┬─────┘            └───────────┘
        │                      │
        ▼                      ▼
 ┌─────────────┐        ┌─────────────┐      ┌───────────────┐
 │Verification │───────►│    Media    │─────►│ File Storage  │
 └─────────────┘        └─────────────┘      └───────────────┘
        │                      │
        ▼                      ▼
 ┌─────────────┐        ┌─────────────┐      ┌───────────────┐
 │ Moderation  │        │   Search    │◄────►│ Recommendation │
 └─────────────┘        └─────────────┘      └───────────────┘
        │                      │
        ▼                      ▼
 ┌─────────────┐        ┌─────────────┐      ┌───────────────┐
 │Report&Block │        │  Interest   │─────►│     Chat       │
 └─────────────┘        └─────────────┘      └───────┬───────┘
                               │                      ▼
                               ▼               ┌───────────────┐
                        ┌─────────────┐        │  WebSocket    │
                        │Subscription │        └───────────────┘
                        └──────┬──────┘
                               ▼
                        ┌─────────────┐
                        │  Payment    │
                        └─────────────┘

  Cross-cutting (called by nearly everyone):
  Notification ← Email/SMS/WhatsApp, Analytics ← all, Audit ← sensitive actions,
  Scheduler → time-based triggers, Common Configuration ← all
```

# 3. Development Order

**Phase 1 — Foundation**
Common Configuration, Common Library, Gateway, Identity, File Storage, User Service

**Phase 2 — Core Profile Experience**
Partner Preference, Media, Location, Verification, Search, Notification (+ Email/SMS/WhatsApp stubs)

**Phase 3 — Engagement & Monetization**
Interest, Chat, WebSocket, Activity, Recommendation, Subscription, Payment

**Phase 4 — Trust, Growth & Operations**
Report & Block, Moderation, Support, CMS, Advertisement, Analytics, Admin, Audit, Scheduler

Each phase should be feature-complete and independently deployable before the next phase begins integration.

# 4. Deployment Order

1. Infrastructure layer: Postgres clusters, Redis, RabbitMQ, MinIO, Elasticsearch, Kafka (if enabled)
2. Common Configuration Service, Common Library artifacts
3. Identity Service, File Storage Service
4. Gateway (routes updated incrementally as services come online)
5. User, Location, Media, Verification, Partner Preference
6. Search, Recommendation
7. Interest, Chat, WebSocket, Activity
8. Subscription, Payment
9. Notification, Email, SMS, WhatsApp
10. Report & Block, Moderation, Audit
11. CMS, Advertisement, Support
12. Analytics, Admin, Scheduler
13. Observability stack (Prometheus/Grafana/Loki/OTel) deployed alongside from step 1 onward, not last — but validated end-to-end once all services are live

# 5. Scaling Strategy

- **Stateless services** (Gateway, WebSocket, most API services) scale horizontally behind Kubernetes HPA on CPU/request-latency metrics
- **Read-heavy services** (Search, CMS, Location) lean on aggressive Redis caching and read replicas before adding compute
- **Write-heavy services** (Chat, Activity, Analytics ingestion) partition/shard data by user-id hash as volume grows
- **Compute-heavy services** (Media transcoding, Recommendation model training, Moderation AI inference) run as separately-scaled worker pools, decoupled from the API pods
- **Payment Service** scaled conservatively with strict resource isolation given compliance requirements, not purely for throughput
- Database scaling: vertical scaling first, then read replicas, then sharding only for services with proven high write volume (Chat, Activity, Analytics)
- Use Kafka (not RabbitMQ) once event throughput on Analytics/Audit paths exceeds what a single RabbitMQ cluster comfortably sustains

# 6. Security Checklist

- [ ] All inter-service traffic over mTLS or a service-mesh-enforced encrypted network
- [ ] JWT signed with RS256, public key distributed via JWKS endpoint, rotated periodically
- [ ] Secrets never in env files committed to git — use a secrets manager (Vault/K8s Secrets/cloud KMS)
- [ ] Payment Service network-isolated; PCI-DSS scope minimized
- [ ] Rate limiting at Gateway for all public endpoints (per-IP and per-user)
- [ ] Input validation and output encoding at every service boundary (no trust in upstream validation alone)
- [ ] Password hashing with Argon2id, never reversible encryption
- [ ] OTP brute-force protection (attempt limits + backoff)
- [ ] Role-based access control enforced server-side on every Admin/Moderator endpoint, not just hidden in UI
- [ ] Audit Service captures every sensitive state change, immutably
- [ ] File uploads virus-scanned and MIME-validated before persistence
- [ ] Signed/time-limited URLs for all private media access, never public bucket paths
- [ ] Regular dependency vulnerability scanning (Dependabot/Snyk) per service repo
- [ ] Data-at-rest encryption on all databases and object storage
- [ ] GDPR/data-subject-request support (export/delete) coordinated across services via Audit + Admin

# 7. Performance Checklist

- [ ] p99 latency budgets defined per service and tracked in Grafana
- [ ] Redis cache-hit ratio monitored for Search, CMS, Location, Subscription entitlement lookups
- [ ] Database indexes reviewed against actual query patterns (not just foreign keys)
- [ ] N+1 query patterns eliminated in all list/aggregate endpoints
- [ ] Elasticsearch query profiling for slow search filters
- [ ] Async/background processing used for anything non-blocking (media processing, notification dispatch, model scoring)
- [ ] Connection pooling tuned per service (DB, Redis, HTTP clients)
- [ ] CDN in front of all static/public media
- [ ] Load testing performed on Search, Chat, and Gateway before major launches
- [ ] Circuit breakers/timeouts on all synchronous inter-service REST calls to prevent cascading failures

# 8. Production Readiness Checklist

- [ ] Every service has health/readiness/liveness endpoints wired into Kubernetes probes
- [ ] CI/CD pipeline (GitHub Actions) per service: lint → test → build → scan → deploy
- [ ] Centralized structured logging (Loki) with correlation/trace IDs propagated across service calls
- [ ] Distributed tracing (OpenTelemetry) covering full request paths across services
- [ ] Alerting rules in Grafana for error-rate, latency, and queue-depth thresholds
- [ ] Runbooks documented per service for common incident types
- [ ] Database backup/restore tested per service, not just configured
- [ ] Disaster-recovery plan defined (RTO/RPO targets) for Identity, Payment, User data
- [ ] Blue-green or canary deployment strategy validated in staging before prod rollout
- [ ] Load/soak testing completed for launch-critical services (Gateway, Identity, Search, Chat)
- [ ] Terms of Service, Privacy Policy, and data-retention policies published via CMS before public launch
- [ ] On-call rotation and escalation policy defined for production incidents
