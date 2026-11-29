# Razorpay Payment Integration — Local Testing Guide

## 1. Prerequisites

1. A personal Razorpay account in **Test Mode** (dashboard.razorpay.com → toggle
   "Test Mode" top-right).
2. Test API keys: **Settings → API Keys → Generate Test Key** → copy the
   Key ID (`rzp_test_...`) and Key Secret.
3. Fill `services/revenue-service/.env`:
   ```env
   RAZORPAY_KEY_ID=rzp_test_xxxxx
   RAZORPAY_KEY_SECRET=xxxxx
   RAZORPAY_WEBHOOK_SECRET=xxxxx   # see step 3 below
   RAZORPAY_MODE=test
   ```

## 2. Local webhook tunneling

Razorpay's servers must reach your local FastAPI instance to deliver webhook
events. Since `localhost` isn't reachable from the internet, tunnel it:

```bash
# Any of these work — ngrok used here as the example
ngrok http 8018
```

This gives a public HTTPS URL like `https://abcd1234.ngrok-free.app`. In the
Razorpay Dashboard: **Settings → Webhooks → Add New Webhook**:

- **Webhook URL**: `https://abcd1234.ngrok-free.app/api/v1/payments/razorpay/webhook`
- **Secret**: generate a random string, put it in both the Razorpay dashboard
  field and `RAZORPAY_WEBHOOK_SECRET` in `.env` — they must match exactly,
  since `app/services/razorpay_client.py::verify_webhook_signature` HMACs the
  raw request body with this value and rejects anything that doesn't match.
- **Active events**: `payment.captured`, `payment.failed`,
  `subscription.activated`, `subscription.cancelled`, `subscription.completed`,
  `subscription.paused`, `subscription.resumed`.

Signature verification is never skipped for local/tunnelled traffic — the
same check runs regardless of environment (see `app/api.py::razorpay_webhook`).

## 3. Running the service

```bash
cd services/revenue-service
python -m venv .venv && .venv/Scripts/activate   # or source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8018
```

## 4. End-to-end test steps

1. Start `auth-service` (8001), `revenue-service` (8018), and `apps/web`
   (`npm run dev`).
2. Log in as an admin with the `revenue:manage` permission (super_admin role).
3. Go to **/admin/plans** → Create Plan (e.g. "Gold", ₹999, 90 days,
   features: "Contact access, Advanced search, Send interest, Profile
   visibility").
4. Log in as a normal user → go to **/dashboard/membership** → "Membership
   Plan" tab → confirm the Gold plan appears (only active plans are listed).
5. Click "Choose Plan" → Razorpay Checkout opens.
6. Complete payment with a Razorpay **test card**:
   - Card: `4111 1111 1111 1111`, any future expiry, any CVV, OTP `1234` if prompted (or use a test UPI VPA `success@razorpay`).
7. On success, the frontend calls `POST /api/v1/payments/verify` with the
   signed response — confirm the toast shows "Gold membership activated!"
   and the "Membership Status" tab shows the active plan and expiry date.
8. Check the webhook: the tunnel logs (`ngrok http` terminal, or ngrok's web
   UI at `http://127.0.0.1:4040`) should show a `POST
   /api/v1/payments/razorpay/webhook` with a `200` response shortly after
   payment — this is `payment.captured` confirming the same state
   independently of the browser callback.
9. **PostgreSQL check**:
   ```sql
   -- against revenue_db
   SELECT status, amount, razorpay_payment_id FROM payments ORDER BY created_at DESC LIMIT 1;
   SELECT status, start_date, end_date FROM subscriptions ORDER BY created_at DESC LIMIT 1;
   SELECT event_type, processed FROM payment_events ORDER BY created_at DESC LIMIT 1;
   ```
10. **Premium access check**: call `GET /api/v1/premium/check` with the
    user's bearer token — expect `200 {"access": "granted", ...}`. Log in as
    a *different*, non-subscribed user and repeat — expect `403 "Subscription
    Required"`.
11. **Admin dashboard**: `/admin/payments` and `/admin/subscriptions` should
    show the new payment/subscription; `GET /api/v1/admin/dashboard` should
    show `active_subscribers: 1`, `total_revenue: 999`.

## 5. Failure-path test

Use Razorpay's documented test failure card (`4000 0000 0000 0002` triggers a
decline) — confirm:
- The payment row ends up `status="failed"` with a `failure_reason`.
- The subscription stays `status="pending"` (never activated).
- `/dashboard/membership` still shows "No Active Plan".

## 6. Duplicate webhook test

Razorpay's Dashboard lets you **resend** any webhook delivery
(Settings → Webhooks → click a delivery → "Resend"). Resend the same
`payment.captured` event twice:
- First delivery: `payment_events` gets a new row, `processed=true`.
- Second (identical) delivery: response is `{"status": "duplicate_ignored"}`,
  no new row is inserted (unique constraint on `event_id`, which is a SHA-256
  hash of the raw webhook body — see `app/models.py::PaymentEvent`), and the
  payment/subscription rows are untouched.
