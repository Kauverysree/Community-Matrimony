"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, Star } from "lucide-react";

import {
  activatePlan,
  createPlan,
  deactivatePlan,
  extractApiErrorMessage,
  listAllPlans,
  updatePlan,
  type SubscriptionPlan,
} from "@/lib/api/revenue";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";

interface PlanFormState {
  name: string;
  price: string;
  duration_days: string;
  description: string;
  features: string;
}

const EMPTY_FORM: PlanFormState = { name: "", price: "", duration_days: "", description: "", features: "" };

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export default function PlansPage() {
  const [plans, setPlans] = React.useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingPlan, setEditingPlan] = React.useState<SubscriptionPlan | null>(null);
  const [form, setForm] = React.useState<PlanFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = React.useState(false);

  const loadPlans = React.useCallback(async () => {
    try {
      setPlans(await listAllPlans());
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  const toggleEnabled = async (plan: SubscriptionPlan) => {
    try {
      const updated = plan.is_active ? await deactivatePlan(plan.id) : await activatePlan(plan.id);
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? updated : p)));
      toast.success(`${plan.name} ${updated.is_active ? "activated" : "deactivated"}`);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not update plan status"));
    }
  };

  const openEdit = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    setForm({
      name: plan.name,
      price: String(plan.price),
      duration_days: String(plan.duration_days),
      description: plan.description ?? "",
      features: plan.features.join(", "),
    });
    setCreateOpen(true);
  };

  const openCreate = () => {
    setEditingPlan(null);
    setForm(EMPTY_FORM);
    setCreateOpen(true);
  };

  const submitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const features = form.features
      .split(",")
      .map((f) => f.trim())
      .filter(Boolean);
    try {
      if (editingPlan) {
        const updated = await updatePlan(editingPlan.id, {
          name: form.name,
          price: Number(form.price),
          duration_days: Number(form.duration_days),
          description: form.description || undefined,
          features,
        });
        setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        toast.success("Plan updated");
      } else {
        const created = await createPlan({
          name: form.name,
          price: Number(form.price),
          duration_days: Number(form.duration_days),
          description: form.description || undefined,
          features,
        });
        setPlans((prev) => [created, ...prev]);
        toast.success("New plan created");
      }
      setCreateOpen(false);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not save plan"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Plans" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-section">Subscription Plans</h1>
          <p className="text-muted">Create and manage membership tiers.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Create Plan
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading plans…</p>
      ) : plans.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted">No plans yet - create the first one.</Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <Card key={plan.id} className="relative flex flex-col gap-4 p-5">
              {!plan.is_active && (
                <span className="absolute -top-3 right-4 flex items-center gap-1 rounded-full bg-zinc-400 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  Inactive
                </span>
              )}
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{plan.name}</h3>
                <Switch checked={plan.is_active} onChange={() => toggleEnabled(plan)} />
              </div>
              <div>
                <span className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-50">
                  {formatCurrency(plan.price, plan.currency)}
                </span>
                <span className="ml-1 text-sm text-zinc-400">/ {plan.duration_days} days</span>
              </div>
              {plan.description && <p className="text-xs text-zinc-500 dark:text-zinc-400">{plan.description}</p>}
              <ul className="flex flex-col gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-1.5">
                    <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-500" /> {f}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-center justify-between border-t border-admin-border pt-3">
                <Badge variant="secondary">{plan.razorpay_plan_id ? "Razorpay-linked" : "One-time order"}</Badge>
                <button onClick={() => openEdit(plan)} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary">
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent onClose={() => setCreateOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editingPlan ? "Edit Subscription Plan" : "Create Subscription Plan"}</DialogTitle>
            <DialogDescription>Define pricing and feature limits for this tier.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitPlan} className="flex flex-col gap-4">
            <FormField label="Plan Name" required>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Gold" required />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Price (₹)" required>
                <Input
                  type="number"
                  min={1}
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  placeholder="999"
                  required
                />
              </FormField>
              <FormField label="Duration (days)" required>
                <Input
                  type="number"
                  min={1}
                  value={form.duration_days}
                  onChange={(e) => setForm((f) => ({ ...f, duration_days: e.target.value }))}
                  placeholder="90"
                  required
                />
              </FormField>
            </div>
            <FormField label="Description">
              <Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Short summary shown to users" />
            </FormField>
            <FormField label="Features (comma-separated)">
              <Input
                value={form.features}
                onChange={(e) => setForm((f) => ({ ...f, features: e.target.value }))}
                placeholder="Contact access, Advanced search, Send interest"
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}>{submitting ? "Saving…" : editingPlan ? "Save Changes" : "Create Plan"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
