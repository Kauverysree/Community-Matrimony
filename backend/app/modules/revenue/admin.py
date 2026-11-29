"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Same delegated-login
pattern as bride-service/app/admin.py — see that file for why each service
runs its own console instead of one shared multi-DB console."""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.revenue.core import settings
from app.modules.revenue.db import engine
from app.modules.revenue.models import Invoice, Payment, PaymentEvent, Subscription, SubscriptionPlan

ADMIN_CONSOLE_ROLES = {"super_admin"}


class AdminAuth(AuthenticationBackend):
    async def login(self, request: Request) -> bool:
        form = await request.form()
        email, password = form.get("username"), form.get("password")
        if not email or not password:
            return False

        async with httpx.AsyncClient(base_url=settings.user_service_url, timeout=10.0) as client:
            response = await client.post(
                "/api/v1/auth/login", json={"email": str(email), "password": str(password)}
            )
        if response.status_code != 200:
            return False

        body = response.json()
        access_token = body["tokens"]["access_token"]
        roles = set(body.get("user", {}).get("roles", []))
        if roles.isdisjoint(ADMIN_CONSOLE_ROLES):
            return False
        request.session["access_token"] = access_token
        return True

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        token = request.session.get("access_token")
        if not token:
            return False
        try:
            payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        except JWTError:
            return False
        return not set(payload.get("roles", [])).isdisjoint(ADMIN_CONSOLE_ROLES)


class SubscriptionPlanAdmin(ModelView, model=SubscriptionPlan):
    name_plural = "Subscription Plans"
    can_create = True
    can_edit = True
    can_delete = False  # plans are deactivated (is_active), never hard-deleted — may have historical subscriptions
    column_list = [
        SubscriptionPlan.name, SubscriptionPlan.price, SubscriptionPlan.duration_days,
        SubscriptionPlan.is_active, SubscriptionPlan.created_at,
    ]
    column_searchable_list = [SubscriptionPlan.name]
    column_sortable_list = [SubscriptionPlan.price, SubscriptionPlan.created_at]


class SubscriptionAdmin(ModelView, model=Subscription):
    name_plural = "Subscriptions"
    # Lifecycle is driven entirely by the verified payment/webhook flow in
    # app/api.py — the admin console is read-only here so an operator can't
    # hand-flip a row to "active" without a corresponding paid Payment.
    can_create = False
    can_edit = False
    can_delete = False
    column_list = [
        Subscription.user_id, Subscription.plan_id, Subscription.amount,
        Subscription.status, Subscription.start_date, Subscription.end_date, Subscription.created_at,
    ]
    column_sortable_list = [Subscription.created_at, Subscription.amount, Subscription.end_date]


class PaymentAdmin(ModelView, model=Payment):
    name_plural = "Payments"
    can_create = False  # payments only originate from the checkout/verify/webhook flow
    can_edit = False
    can_delete = False
    column_list = [
        Payment.user_id, Payment.subscription_id, Payment.amount, Payment.payment_method,
        Payment.status, Payment.razorpay_payment_id, Payment.payment_date, Payment.created_at,
    ]
    column_searchable_list = [Payment.razorpay_payment_id, Payment.razorpay_order_id]
    column_sortable_list = [Payment.created_at, Payment.amount]


class PaymentEventAdmin(ModelView, model=PaymentEvent):
    name_plural = "Payment Events (Webhook Log)"
    can_create = False
    can_edit = False
    can_delete = False
    column_list = [PaymentEvent.event_type, PaymentEvent.event_id, PaymentEvent.processed, PaymentEvent.created_at]
    column_searchable_list = [PaymentEvent.event_id]
    column_sortable_list = [PaymentEvent.created_at]


class InvoiceAdmin(ModelView, model=Invoice):
    name_plural = "Invoices"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        Invoice.invoice_number, Invoice.payment_id, Invoice.amount,
        Invoice.due_date, Invoice.status,
    ]
    column_searchable_list = [Invoice.invoice_number]
    column_sortable_list = [Invoice.due_date, Invoice.amount]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Revenue Service DB Viewer",
    )
    admin.add_view(SubscriptionPlanAdmin)
    admin.add_view(SubscriptionAdmin)
    admin.add_view(PaymentAdmin)
    admin.add_view(InvoiceAdmin)
    admin.add_view(PaymentEventAdmin)
