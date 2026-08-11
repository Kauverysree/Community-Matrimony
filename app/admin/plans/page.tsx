"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Check, Star } from "lucide-react";

import { PLANS, type Plan } from "@/lib/admin/plans-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";

export default function PlansPage() {
  const [plans, setPlans] = React.useState<Plan[]>(PLANS);
  const [createOpen, setCreateOpen] = React.useState(false);

  const toggleEnabled = (id: string) => {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)));
    toast.success("Plan status updated");
  };

  const deletePlan = (id: string) => {
    setPlans((prev) => prev.filter((p) => p.id !== id));
    toast.success("Plan deleted");
  };

  const createPlan = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success("New plan created");
    setCreateOpen(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Plans" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Subscription Plans</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Create and manage membership tiers.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Create Plan
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-5">
        {plans.map((plan) => (
          <Card key={plan.id} className={`relative flex flex-col gap-4 p-5 ${plan.name === "Gold" ? "ring-2 ring-admin-primary" : ""}`}>
            {plan.name === "Gold" && (
              <span className="absolute -top-3 right-4 flex items-center gap-1 rounded-full bg-admin-primary px-2.5 py-0.5 text-[10px] font-bold text-white">
                <Star className="h-3 w-3 fill-white" /> Popular
              </span>
            )}
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{plan.name}</h3>
              <Switch checked={plan.enabled} onChange={() => toggleEnabled(plan.id)} />
            </div>
            <div>
              <span className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-50">
                {plan.price === 0 ? "Free" : `₹${plan.price.toLocaleString("en-IN")}`}
              </span>
              <span className="ml-1 text-sm text-zinc-400">/ {plan.duration}</span>
            </div>
            <div className="flex flex-col gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <p>{plan.contactLimit}</p>
              <p>{plan.chatLimit}</p>
              <p>{plan.profileVisibility}</p>
              {plan.featuredListing && <p className="font-medium text-admin-primary">Featured listing included</p>}
            </div>
            <ul className="flex flex-col gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-1.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {f}
                </li>
              ))}
            </ul>
            <div className="mt-auto flex items-center justify-between border-t border-admin-border pt-3">
              <Badge variant="secondary">{plan.subscribers.toLocaleString("en-IN")} subscribers</Badge>
              <div className="flex gap-1">
                <button onClick={() => toast("Edit plan")} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary">
                  <Pencil className="h-4 w-4" />
                </button>
                <button onClick={() => deletePlan(plan.id)} className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent onClose={() => setCreateOpen(false)}>
          <DialogHeader>
            <DialogTitle>Create Subscription Plan</DialogTitle>
            <DialogDescription>Define pricing and feature limits for the new tier.</DialogDescription>
          </DialogHeader>
          <form onSubmit={createPlan} className="flex flex-col gap-4">
            <FormField label="Plan Name" required><Input placeholder="e.g. Platinum" required /></FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Price (₹)" required><Input type="number" placeholder="0" required /></FormField>
              <FormField label="Duration" required><Input placeholder="e.g. 6 Months" required /></FormField>
              <FormField label="Contact Limit"><Input placeholder="e.g. 100 contacts" /></FormField>
              <FormField label="Chat Limit"><Input placeholder="e.g. Unlimited" /></FormField>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit">Create Plan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
