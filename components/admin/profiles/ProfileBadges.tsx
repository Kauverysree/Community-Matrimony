import { CheckCircle2, Clock3, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { ProfileStatus, VerificationStatus, SubscriptionTier } from "@/lib/admin/dummy-data";

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === "verified")
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3" /> Verified
      </Badge>
    );
  if (status === "rejected")
    return (
      <Badge variant="danger">
        <XCircle className="h-3 w-3" /> Rejected
      </Badge>
    );
  return (
    <Badge variant="warning">
      <Clock3 className="h-3 w-3" /> Pending
    </Badge>
  );
}

const STATUS_MAP: Record<ProfileStatus, { label: string; variant: "success" | "secondary" | "danger" | "warning" }> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "secondary" },
  suspended: { label: "Suspended", variant: "danger" },
  pending_approval: { label: "Pending Approval", variant: "warning" },
};

export function StatusBadge({ status }: { status: ProfileStatus }) {
  const meta = STATUS_MAP[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

const SUB_MAP: Record<SubscriptionTier, string> = {
  Free: "border-zinc-300 text-zinc-500",
  Silver: "border-slate-300 text-slate-600",
  Gold: "border-amber-300 text-amber-700 bg-amber-50 dark:bg-amber-500/10",
  Diamond: "border-sky-300 text-sky-700 bg-sky-50 dark:bg-sky-500/10",
  VIP: "border-admin-primary/40 text-admin-primary-dark bg-admin-primary-light",
};

export function SubscriptionBadge({ tier }: { tier: SubscriptionTier }) {
  return <Badge variant="outline" className={SUB_MAP[tier]}>{tier}</Badge>;
}
