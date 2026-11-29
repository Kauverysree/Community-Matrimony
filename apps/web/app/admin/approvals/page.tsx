"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  Search,
  Clock3,
  Inbox,
  MapPin,
  GraduationCap,
  Briefcase,
} from "lucide-react";

import { listProfiles, toUiProfile, updateProfile } from "@/lib/api/profiles";
import { extractApiErrorMessage } from "@/lib/api/client";
import type { Profile } from "@/lib/admin/dummy-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

export default function ProfileApprovalPage() {
  const [pending, setPending] = React.useState<Profile[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [target, setTarget] = React.useState<{ profile: Profile; action: "approve" | "reject" } | null>(null);
  const [reason, setReason] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const rows = await listProfiles({ status: "pending_approval" });
      setPending(rows.map(toUiProfile));
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, "Could not load the approval queue"));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const filtered = React.useMemo(() => {
    if (!search.trim()) return pending;
    const q = search.trim().toLowerCase();
    return pending.filter((p) => `${p.name} ${p.profileId} ${p.city} ${p.community}`.toLowerCase().includes(q));
  }, [pending, search]);

  const confirm = async () => {
    if (!target) return;
    // `reason` has no backing column on Profile (see services/auth-service
    // app/models/profile.py) - there's no moderation-comment field yet, so
    // it's accepted in the UI but not persisted. Flagged rather than faked.
    try {
      await updateProfile(target.profile.id, { status: target.action === "approve" ? "approved" : "rejected" });
      toast.success(`${target.profile.name} ${target.action === "approve" ? "approved" : "rejected"}`);
      setTarget(null);
      setReason("");
      await load();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not update the profile"));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Breadcrumb items={[{ label: "Profile Approval" }]} />
          <h1 className="heading-section">Profile Approval Queue</h1>
          <p className="text-muted">Review newly submitted profiles and approve or reject them before they go live.</p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-xl border border-admin-border bg-admin-surface px-4 py-3 shadow-sm sm:self-auto">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400">
            <Clock3 className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">{loading ? "-" : pending.length}</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Awaiting decision</p>
          </div>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400">
          <span>{loadError}</span>
          <Button size="sm" variant="outline" onClick={() => load()}>Retry</Button>
        </div>
      )}

      {!loading && !loadError && pending.length > 0 && (
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, ID, or city…"
            className="pl-9"
          />
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="animate-pulse p-5">
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 rounded-full bg-admin-surface-2" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 rounded bg-admin-surface-2" />
                  <div className="h-3 w-1/3 rounded bg-admin-surface-2" />
                </div>
              </div>
              <div className="mt-4 h-3 w-4/5 rounded bg-admin-surface-2" />
              <div className="mt-5 flex gap-2">
                <div className="h-9 flex-1 rounded-md bg-admin-surface-2" />
                <div className="h-9 flex-1 rounded-md bg-admin-surface-2" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {!loading && !loadError && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((profile) => (
            <Card key={profile.id} className="flex flex-col gap-4 p-5 transition-shadow hover:shadow-md">
              <div className="flex items-start gap-3.5">
                <Avatar src={profile.photo} alt={profile.name} size={56} />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/${profile.gender}s/${profile.id}`}
                    className="block truncate text-[15px] font-semibold text-zinc-800 hover:text-admin-primary dark:text-zinc-100"
                  >
                    {profile.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {profile.profileId} · {profile.age} yrs · Submitted {profile.registeredOn}
                  </p>
                </div>
                <Badge variant="warning" className="shrink-0">Pending</Badge>
              </div>

              <div className="flex flex-col gap-1.5 rounded-lg bg-admin-surface-2/50 px-3 py-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  {profile.city} · {profile.community}
                </span>
                <span className="flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  {profile.education}
                </span>
                <span className="flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  {profile.occupation}
                </span>
              </div>

              <div className="mt-auto flex gap-2 pt-1">
                <Button size="sm" className="flex-1" onClick={() => setTarget({ profile, action: "approve" })}>
                  <CheckCircle2 className="h-4 w-4" /> Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  onClick={() => setTarget({ profile, action: "reject" })}
                >
                  <XCircle className="h-4 w-4" /> Reject
                </Button>
              </div>
            </Card>
          ))}

          {pending.length === 0 && (
            <div className="col-span-full flex flex-col items-center gap-3 py-20 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-admin-surface-2 text-zinc-400">
                <Inbox className="h-6 w-6" />
              </span>
              <div>
                <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">All caught up</p>
                <p className="text-xs text-zinc-400">No profiles are waiting for approval right now.</p>
              </div>
            </div>
          )}

          {pending.length > 0 && filtered.length === 0 && (
            <p className="col-span-full py-16 text-center text-sm text-zinc-400">No profiles match your search.</p>
          )}
        </div>
      )}

      <Dialog open={!!target} onOpenChange={(v) => !v && setTarget(null)}>
        {target && (
          <DialogContent onClose={() => setTarget(null)}>
            <DialogHeader>
              <DialogTitle>{target.action === "approve" ? "Approve" : "Reject"} {target.profile.name}</DialogTitle>
              <DialogDescription>Add a reason/comment (not yet persisted - see note in code).</DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-3 rounded-lg bg-admin-surface-2/50 px-3 py-2.5">
              <Avatar src={target.profile.photo} alt={target.profile.name} size={40} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">{target.profile.name}</p>
                <p className="text-xs text-zinc-400">{target.profile.profileId} · {target.profile.city}</p>
              </div>
            </div>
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
