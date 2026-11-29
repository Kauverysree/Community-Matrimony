import { revenueApiClient, extractApiErrorMessage } from "@/lib/api/client";

// Mirrors services/revenue-service/app/schemas.py::SubscriptionPlanResponse.
export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  duration_days: number;
  razorpay_plan_id: string | null;
  features: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// Mirrors services/revenue-service/app/schemas.py::SubscriptionResponse /
// SubscriptionWithPlanResponse.
export interface Subscription {
  id: string;
  user_id: string;
  plan_id: string;
  plan_name?: string;
  razorpay_subscription_id: string | null;
  status: "pending" | "active" | "expired" | "cancelled" | "paused";
  amount: number;
  currency: string;
  start_date: string | null;
  end_date: string | null;
  next_billing_date: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

// Mirrors services/revenue-service/app/schemas.py::PaymentResponse.
export interface Payment {
  id: string;
  user_id: string;
  subscription_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "success" | "failed";
  payment_method: string | null;
  payment_date: string | null;
  failure_reason: string | null;
  created_at: string;
}

// Mirrors services/revenue-service/app/schemas.py::AdminDashboardStats.
export interface AdminDashboardStats {
  total_plans: number;
  active_plans: number;
  active_subscribers: number;
  expired_subscribers: number;
  successful_payments: number;
  failed_payments: number;
  total_revenue: number;
}

// Mirrors services/revenue-service/app/schemas.py::CheckoutResponse.
export interface CheckoutOrder {
  order_id: string;
  razorpay_key_id: string;
  amount: number;
  currency: string;
  plan_id: string;
  plan_name: string;
  subscription_id: string;
  payment_id: string;
}

export interface SubscriptionPlanInput {
  name: string;
  description?: string;
  price: number;
  currency?: string;
  duration_days: number;
  features: string[];
}

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------
export async function listActivePlans(): Promise<SubscriptionPlan[]> {
  try {
    const { data } = await revenueApiClient.get<SubscriptionPlan[]>("/plans/active");
    return data;
  } catch {
    return [];
  }
}

export async function listAllPlans(): Promise<SubscriptionPlan[]> {
  try {
    const { data } = await revenueApiClient.get<SubscriptionPlan[]>("/plans");
    return data;
  } catch {
    return [];
  }
}

export async function createPlan(payload: SubscriptionPlanInput): Promise<SubscriptionPlan> {
  const { data } = await revenueApiClient.post<SubscriptionPlan>("/plans", payload);
  return data;
}

export async function updatePlan(planId: string, payload: Partial<SubscriptionPlanInput>): Promise<SubscriptionPlan> {
  const { data } = await revenueApiClient.patch<SubscriptionPlan>(`/plans/${planId}`, payload);
  return data;
}

export async function activatePlan(planId: string): Promise<SubscriptionPlan> {
  const { data } = await revenueApiClient.post<SubscriptionPlan>(`/plans/${planId}/activate`);
  return data;
}

export async function deactivatePlan(planId: string): Promise<SubscriptionPlan> {
  const { data } = await revenueApiClient.post<SubscriptionPlan>(`/plans/${planId}/deactivate`);
  return data;
}

// ---------------------------------------------------------------------------
// Checkout / payment verification. Only ever sends plan_id - the backend
// resolves the real price from PostgreSQL; this client must never add an
// `amount` field to the checkout request.
// ---------------------------------------------------------------------------
export async function createCheckoutOrder(planId: string): Promise<CheckoutOrder> {
  const { data } = await revenueApiClient.post<CheckoutOrder>("/payments/checkout", { plan_id: planId });
  return data;
}

export interface PaymentVerifyPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export async function verifyPayment(payload: PaymentVerifyPayload): Promise<Subscription> {
  const { data } = await revenueApiClient.post<Subscription>("/payments/verify", payload);
  return data;
}

// ---------------------------------------------------------------------------
// Current-user views
// ---------------------------------------------------------------------------
export async function getMySubscription(): Promise<Subscription | null> {
  try {
    const { data } = await revenueApiClient.get<Subscription | null>("/subscriptions/me");
    return data ?? null;
  } catch {
    return null;
  }
}

export async function getMyPayments(): Promise<Payment[]> {
  try {
    const { data } = await revenueApiClient.get<Payment[]>("/payments/me");
    return data;
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------
export async function listAllSubscriptions(): Promise<Subscription[]> {
  try {
    const { data } = await revenueApiClient.get<Subscription[]>("/subscriptions");
    return data;
  } catch {
    return [];
  }
}

export async function listAllPayments(): Promise<Payment[]> {
  try {
    const { data } = await revenueApiClient.get<Payment[]>("/payments");
    return data;
  } catch {
    return [];
  }
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats | null> {
  try {
    const { data } = await revenueApiClient.get<AdminDashboardStats>("/admin/dashboard");
    return data;
  } catch {
    return null;
  }
}

export { extractApiErrorMessage };
