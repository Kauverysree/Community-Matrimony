"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Camera, CheckCircle2, Images, ShieldCheck, XCircle } from "lucide-react";

import {
  approvePhoto,
  listPhotosForReview,
  listProfiles,
  rejectPhoto,
  rejectSelfie,
  toUiProfile,
  verifySelfie,
  type ApiProfileListItem,
  type PhotoReviewItem,
} from "@/lib/api/profiles";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SmartImage } from "@/components/media/SmartImage";
import { cn } from "@/lib/utils";

type ReviewStatus = "pending_review" | "approved" | "rejected";
type Queue = "selfie" | "gallery";

const TABS: { value: ReviewStatus; label: string; emptyText: Record<Queue, string> }[] = [
  {
    value: "pending_review",
    label: "Awaiting Approval",
    emptyText: { selfie: "No verification photos waiting for approval.", gallery: "No gallery photos waiting for approval." },
  },
  { value: "approved", label: "Approved", emptyText: { selfie: "No approved photos yet.", gallery: "No approved gallery photos yet." } },
  { value: "rejected", label: "Rejected", emptyText: { selfie: "No rejected photos.", gallery: "No rejected gallery photos." } },
];

const REJECT_PRESETS = [
  "Face is not clearly visible",
  "Photo is blurry or too dark",
  "Group photo - only you should be in the photo",
  "Face is covered (sunglasses / mask)",
  "Does not match the profile details",
];

/** A single review card, identical for selfies and gallery photos. */
interface ReviewRow {
  id: string;
  profileId: string;
  profileType: "bride" | "groom";
  name: string;
  code: string;
  subtitle: string;
  photoUrl: string | null;
  reason: string | null;
  submittedAt: string | null;
}

function selfieRow(p: ApiProfileListItem): ReviewRow {
  const ui = toUiProfile(p);
  return {
    id: p.id,
    profileId: p.id,
    profileType: p.profile_type,
    name: p.name,
    code: p.profile_code,
    subtitle: ui.city || p.district || "",
    photoUrl: p.selfie_url,
    reason: p.selfie_rejection_reason ?? null,
    submittedAt: p.selfie_verified_at ?? null,
  };
}

function galleryRow(item: PhotoReviewItem): ReviewRow {
  return {
    id: item.id,
    profileId: item.profile_id,
    profileType: item.profile_type,
    name: item.profile_name,
    code: item.profile_code,
    subtitle: item.is_primary ? "Primary photo" : "Gallery photo",
    photoUrl: item.url,
    reason: item.rejection_reason,
    submittedAt: item.created_at,
  };
}

async function fetchRows(q: Queue, tab: ReviewStatus): Promise<ReviewRow[]> {
  if (q === "selfie") return (await listProfiles({ selfie_status: tab })).map(selfieRow);
  return (await listPhotosForReview(tab)).map(galleryRow);
}

export default function PhotoApprovalPage() {
  const [queue, setQueue] = React.useState<Queue>("selfie");
  const [activeTab, setActiveTab] = React.useState<ReviewStatus>("pending_review");
  // Approving/rejecting never deletes a photo - it only moves between
  // tabs, so the full review history stays visible.
  const [rows, setRows] = React.useState<ReviewRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [rejecting, setRejecting] = React.useState<ReviewRow | null>(null);
  const [reason, setReason] = React.useState("");

  const [reloadToken, setReloadToken] = React.useState(0);

  // State only changes after the fetch resolves (never synchronously in the
  // effect); "loading" is switched on by whatever triggered the reload.
  React.useEffect(() => {
    let cancelled = false;
    fetchRows(queue, activeTab)
      .then((data) => {
        if (cancelled) return;
        setRows(data);
        setLoadError(null);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(extractApiErrorMessage(error, "Could not load this photo queue"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queue, activeTab, reloadToken]);

  const reload = React.useCallback(() => {
    setLoading(true);
    setReloadToken((n) => n + 1);
  }, []);

  const switchQueue = (q: Queue) => {
    if (q === queue) return;
    setLoading(true);
    setQueue(q);
  };

  const switchTab = (tab: ReviewStatus) => {
    if (tab === activeTab) return;
    setLoading(true);
    setActiveTab(tab);
  };

  const approve = async (row: ReviewRow) => {
    setBusyId(row.id);
    try {
      if (queue === "selfie") await verifySelfie(row.id);
      else await approvePhoto(row.id);
      toast.success(`${row.name}'s photo approved`);
      reload();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not approve this photo"));
    } finally {
      setBusyId(null);
    }
  };

  const openReject = (row: ReviewRow) => {
    setReason("");
    setRejecting(row);
  };

  const confirmReject = async () => {
    const row = rejecting;
    if (!row) return;
    setBusyId(row.id);
    try {
      const trimmed = reason.trim() || undefined;
      if (queue === "selfie") await rejectSelfie(row.id, trimmed);
      else await rejectPhoto(row.id, trimmed);
      toast.success(`${row.name}'s photo rejected - they've been notified`);
      setRejecting(null);
      reload();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not reject this photo"));
    } finally {
      setBusyId(null);
    }
  };

  const activeTabDef = TABS.find((t) => t.value === activeTab)!;

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Photo Approval" }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="heading-section">Photo Approval</h1>
          <p className="text-muted">
            Review verification selfies and gallery photos in full HD - click any photo to zoom. Nothing is ever discarded,
            only recategorized.
          </p>
        </div>
        <div className="inline-flex rounded-full border border-admin-border bg-admin-surface p-1 shadow-sm" role="radiogroup">
          {(
            [
              { value: "selfie", label: "Verification Selfies", icon: ShieldCheck },
              { value: "gallery", label: "Gallery Photos", icon: Images },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={queue === value}
              onClick={() => switchQueue(value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition",
                queue === value ? "bg-admin-primary text-white shadow" : "text-zinc-500 hover:text-admin-primary",
              )}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => switchTab(v as ReviewStatus)}>
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {TABS.map((t) => (
          <TabsContent key={t.value} value={t.value}>
            {loadError ? (
              <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {loadError}{" "}
                <button className="underline" onClick={reload}>
                  Retry
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {loading &&
                  Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i} className="flex flex-col gap-3 p-4">
                      <div className="h-64 w-full animate-pulse rounded-xl bg-admin-surface-2" />
                      <div className="h-4 w-2/3 animate-pulse rounded bg-admin-surface-2" />
                    </Card>
                  ))}
                {!loading &&
                  rows.map((row) => (
                    <Card key={row.id} className="flex flex-col gap-3 p-4">
                      <SmartImage
                        src={row.photoUrl}
                        alt={`${row.name}'s ${queue === "selfie" ? "verification selfie" : "photo"}`}
                        sizes="(max-width: 640px) 100vw, 320px"
                        className="h-64 w-full rounded-xl border border-admin-border"
                        onExpired={reload}
                        fallback={
                          <span className="flex flex-col items-center gap-1 text-xs">
                            <Camera className="h-5 w-5" /> No photo
                          </span>
                        }
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/admin/${row.profileType}s/${row.profileId}`}
                          className="block truncate font-semibold text-zinc-800 hover:text-admin-primary dark:text-zinc-100"
                        >
                          {row.name}
                        </Link>
                        <p className="text-xs text-zinc-400">
                          {row.code}
                          {row.subtitle ? ` · ${row.subtitle}` : ""}
                        </p>
                      </div>
                      <StatusBadge status={t.value} />
                      {t.value === "rejected" && row.reason && (
                        <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                          {row.reason}
                        </p>
                      )}
                      <div className="mt-auto flex gap-2">
                        {t.value !== "approved" && (
                          <Button size="sm" className="flex-1" onClick={() => approve(row)} disabled={busyId === row.id}>
                            <CheckCircle2 className="h-4 w-4" /> {busyId === row.id ? "Saving…" : "Approve"}
                          </Button>
                        )}
                        {t.value !== "rejected" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 text-rose-600 hover:bg-rose-50"
                            onClick={() => openReject(row)}
                            disabled={busyId === row.id}
                          >
                            <XCircle className="h-4 w-4" /> Reject
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                {!loading && rows.length === 0 && (
                  <p className="col-span-full py-16 text-center text-sm text-zinc-400">{activeTabDef.emptyText[queue]}</p>
                )}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={!!rejecting} onOpenChange={(open) => !open && setRejecting(null)}>
        <DialogContent onClose={() => setRejecting(null)}>
          <DialogHeader>
            <DialogTitle>Reject {rejecting?.name}&apos;s photo?</DialogTitle>
            <DialogDescription>
              The member is notified with this reason so they know what to fix. They&apos;ll need to submit a new photo.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            {REJECT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition",
                  reason === preset
                    ? "border-admin-primary bg-admin-primary-light text-admin-primary-dark"
                    : "border-admin-border text-zinc-600 hover:border-admin-primary/50 dark:text-zinc-300",
                )}
              >
                {preset}
              </button>
            ))}
          </div>
          <Textarea
            className="mt-3"
            value={reason}
            maxLength={300}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (optional, shown to the member)"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button onClick={confirmReject} disabled={!!rejecting && busyId === rejecting.id}>
              <XCircle className="h-4 w-4" /> {rejecting && busyId === rejecting.id ? "Rejecting…" : "Reject photo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusBadge({ status }: { status: ReviewStatus }) {
  if (status === "approved") return <Badge variant="success" className="w-fit">Approved</Badge>;
  if (status === "rejected") return <Badge variant="danger" className="w-fit">Rejected</Badge>;
  return <Badge variant="warning" className="w-fit">Awaiting Admin Approval</Badge>;
}
