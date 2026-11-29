"""Thin wrapper around the Razorpay SDK. Every credential comes from
app.core.settings (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET,
all env-based) — nothing in this module or its callers ever references an
account-specific value directly, so moving from the developer's personal
test account to the client's live account is a pure environment-variable
change (see .env.example and docs/PAYMENT_MIGRATION.md), with zero changes
to this file or any business logic that calls it."""

import hashlib
import importlib
import logging

from app.modules.revenue.core import settings

logger = logging.getLogger(__name__)


class RazorpayClient:
    def __init__(self) -> None:
        try:
            razorpay = importlib.import_module("razorpay")
        except ModuleNotFoundError as exc:
            raise RuntimeError(
                "Razorpay SDK is required for payment operations; install revenue-service requirements"
            ) from exc
        self._razorpay = razorpay
        self._client = razorpay.Client(auth=(settings.razorpay_key_id, settings.razorpay_key_secret))

    def create_order(self, *, amount_paise: int, currency: str, receipt: str, notes: dict[str, str]) -> dict:
        """Creates a Razorpay Order for the given amount. `amount_paise` must
        already be derived from the plan's DB-stored price by the caller —
        this client never accepts or forwards a caller-supplied amount that
        didn't originate from PostgreSQL."""
        return self._client.order.create(
            {
                "amount": amount_paise,
                "currency": currency,
                "receipt": receipt,
                "notes": notes,
                "payment_capture": 1,
            }
        )

    def verify_payment_signature(self, *, order_id: str, payment_id: str, signature: str) -> bool:
        try:
            self._client.utility.verify_payment_signature(
                {
                    "razorpay_order_id": order_id,
                    "razorpay_payment_id": payment_id,
                    "razorpay_signature": signature,
                }
            )
            return True
        except self._razorpay.errors.SignatureVerificationError:
            return False

    def verify_webhook_signature(self, *, raw_body: bytes, signature: str) -> bool:
        try:
            self._client.utility.verify_webhook_signature(
                raw_body.decode("utf-8"), signature, settings.razorpay_webhook_secret
            )
            return True
        except self._razorpay.errors.SignatureVerificationError:
            return False


def get_razorpay_client() -> RazorpayClient:
    return RazorpayClient()


def compute_webhook_event_id(raw_body: bytes) -> str:
    """Deterministic idempotency key for a webhook delivery. Razorpay retries
    a webhook by resending the identical JSON body, so hashing the raw bytes
    yields the same event_id for every retry of the same event and a
    different one for every distinct event — exactly the property the
    unique constraint on payment_events.event_id needs (see app/models.py)."""
    return hashlib.sha256(raw_body).hexdigest()
