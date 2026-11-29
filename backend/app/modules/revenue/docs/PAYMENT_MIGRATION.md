# Migrating from the developer's Razorpay account to the client's

Every place account identity enters this service is `app/core.py::Settings`
(`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
`RAZORPAY_MODE`) — no other file references a Razorpay credential or account
ID directly. Moving to production is an environment-variable change, not a
code change.

## Steps

1. **Client creates a Razorpay account** and completes KYC/business
   verification (required before Razorpay allows live payment capture).
2. **Client generates live API keys**: Dashboard → Settings → API Keys →
   Generate Live Key. These start with `rzp_live_...`.
3. If recurring (Razorpay-native) subscriptions are introduced later, any
   Razorpay Plan objects must be **recreated inside the client's account** —
   a `razorpay_plan_id` created under the developer's test account
   (`subscription_plans.razorpay_plan_id` in PostgreSQL) is scoped to that
   account and does not exist in the client's account. Under the current
   one-time-order Checkout flow this field is unused (stays `null`), so
   there is nothing to migrate for it today — this note matters only if a
   later change adds native Razorpay subscriptions.
4. **Provide credentials securely** — never via chat/email in plaintext;
   use whatever secrets manager or deployment env-var mechanism the
   production host provides (e.g. a platform's encrypted environment
   variables, not a committed `.env` file).
5. **Set production environment variables**:
   ```env
   RAZORPAY_KEY_ID=rzp_live_xxxxx
   RAZORPAY_KEY_SECRET=xxxxx
   RAZORPAY_WEBHOOK_SECRET=xxxxx
   RAZORPAY_MODE=live
   ENVIRONMENT=production
   ```
   `app/core.py::validate_production_secrets()` refuses to start if
   `ENVIRONMENT` looks production-like while `RAZORPAY_KEY_ID` still starts
   with `rzp_test_` — this is a deliberate fail-fast guard against
   accidentally deploying with the developer's test credentials.
6. **Configure the production webhook** in the client's Razorpay Dashboard,
   pointing at the real public URL:
   `https://<production-domain>/api/v1/payments/razorpay/webhook`.
7. **Verify the webhook secret** matches exactly between the Razorpay
   Dashboard and `RAZORPAY_WEBHOOK_SECRET` — a mismatch causes every webhook
   to be rejected with `400 Invalid webhook signature` (fails closed, never
   processes an unverified event).
8. **Perform one controlled real payment** end-to-end (small amount, e.g. a
   ₹1 test plan created for this purpose and deactivated afterward) using a
   real card/UPI — not a Razorpay test card, since live mode doesn't accept
   those.
9. **Verify PostgreSQL**: the `payments` row shows `status="success"` with a
   real `razorpay_payment_id`, and the `subscriptions` row shows
   `status="active"` with correct `start_date`/`end_date`.
10. **Verify premium access**: `GET /api/v1/premium/check` returns `200` for
    that user.
11. **Only then** flip the plan(s) intended for public use to `is_active=true`
    and announce/enable payments publicly.

## What never changes across this migration

- `app/api.py`, `app/services/razorpay_client.py`, `app/models.py`,
  `app/schemas.py` — zero code changes.
- The database schema and Alembic migrations.
- The frontend (`apps/web/lib/api/revenue.ts`,
  `apps/web/lib/payments/razorpay.ts`, `/dashboard/membership`, admin pages)
  — the frontend never hardcodes a Razorpay key; it only ever receives the
  `razorpay_key_id` returned by `/payments/checkout` for that request.
