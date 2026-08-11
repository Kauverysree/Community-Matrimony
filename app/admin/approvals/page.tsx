"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, XCircle } from "lucide-react";

import { ALL_PROFILES, type Profile } from "@/lib/admin/dummy-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

export default function ProfileApprovalPage() {
  const pending = ALL_PROFILES.filter((p) => p.status === "pending_approval");
  const [target, setTarget] = React.useState<{ profile: Profile; action: "approve" | "reject" } | null>(null);
  const [reason, setReason] = React.useState("");

  const confirm = () => {
    if (!target) return;
    toast.success(`${target.profile.name} ${target.action === "approve" ? "approved" : "rejected"}${reason ? ` — ${reason}` : ""}`);
    setTarget(null);
    setReason("");
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Profile Approval" }]} />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Profile Approval Queue</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{pending.length} profiles awaiting moderation decision.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {pending.map((profile) => (
          <Card key={profile.id} className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-3">
              <Avatar src={profile.photo} alt={profile.name} size={48} />
              <div className="min-w-0 flex-1">
                <Link href={`/admin/${profile.gender}s/${profile.id}`} className="block truncate font-semibold text-zinc-800 hover:text-admin-primary dark:text-zinc-100">
                  {profile.name}
                </Link>
                <p className="text-xs text-zinc-400">{profile.profileId} · {profile.age} yrs · {profile.city}</p>
              </div>
              <Badge variant="warning">Pending</Badge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {profile.education} · {profile.occupation} · {profile.community}
            </p>
            <div className="flex gap-2">
              <Button size="sm" className="flex-1" onClick={() => setTarget({ profile, action: "approve" })}>
                <CheckCircle2 className="h-4 w-4" /> Approve
              </Button>
              <Button size="sm" variant="outline" className="flex-1 text-rose-600 hover:bg-rose-50" onClick={() => setTarget({ profile, action: "reject" })}>
                <XCircle className="h-4 w-4" /> Reject
              </Button>
            </div>
          </Card>
        ))}
        {pending.length === 0 && (
          <p className="col-span-full py-16 text-center text-sm text-zinc-400">No profiles pending approval. 🎉</p>
        )}
      </div>

      <Dialog open={!!target} onOpenChange={(v) => !v && setTarget(null)}>
        {target && (
          <DialogContent onClose={() => setTarget(null)}>
            <DialogHeader>
              <DialogTitle>{target.action === "approve" ? "Approve" : "Reject"} {target.profile.name}</DialogTitle>
              <DialogDescription>Add a reason/comment for the audit trail (optional).</DialogDescription>
            </DialogHeader>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason / comments…" />
            <DialogFooter>
              <Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button>
              <Button onClick={confirm}>Confirm {target.action === "approve" ? "Approval" : "Rejection"}</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
