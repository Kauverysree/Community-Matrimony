"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Camera,
  Check,
  Eye,
  EyeOff,
  FileText,
  Gem,
  Loader2,
  Lock,
  Palette,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { StatTile, StatTileRow } from "@/components/dashboard/shared/StatTile";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Progress } from "@/components/ui/progress";
import { SmartImage } from "@/components/media/SmartImage";
import { uploadMedia, type UploadProgress } from "@/lib/api/media";
import { mediaVariant } from "@/lib/media/url";
import {
  deleteMyPhoto,
  getMyMediaStats,
  getMyProfile,
  listMyAccessRequests,
  listMyPhotos,
  removeMyHoroscope,
  respondToAccessRequest,
  setMyPrimaryPhoto,
  updateMyProfile,
  type AccessRequest,
  type ApiProfile,
  type MediaStats,
  type ProfilePhoto,
} from "@/lib/api/profiles";
import { hasAdminRole, useAuthStore } from "@/lib/stores/auth-store";

// Raw file limits BEFORE client compression - photos are resized to a
// 2560px HD WebP (~0.3–1.5 MB) in the browser, then uploaded straight to
// the private S3 bucket (lib/api/media.ts).
const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
const MAX_HOROSCOPE_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const REQUEST_STATUS_VARIANT: Record<AccessRequest["status"], "warning" | "success" | "danger"> = {
  pending: "warning",
  approved: "success",
  declined: "danger",
};
const REQUEST_STATUS_LABEL: Record<AccessRequest["status"], string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString();
}

const UPLOAD_STAGE_LABEL: Record<UploadProgress["stage"], string> = {
  compressing: "Optimising to HD…",
  uploading: "Uploading securely…",
  processing: "Creating HD versions…",
  done: "Done",
};

function UploadProgressBar({ progress }: { progress: UploadProgress }) {
  return (
    <div className="rounded-xl border border-wed-rose/30 bg-wed-blush/30 px-4 py-3">
      <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-wed-mulberry">
        <span className="flex items-center gap-1.5">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> {UPLOAD_STAGE_LABEL[progress.stage]}
        </span>
        <span>{progress.percent}%</span>
      </div>
      <Progress value={progress.percent} />
    </div>
  );
}

function RequestList({
  items,
  onRespond,
}: {
  items: AccessRequest[];
  onRespond: (request: AccessRequest, accept: boolean) => Promise<void>;
}) {
  const [busyId, setBusyId] = React.useState<string | null>(null);

  if (items.length === 0) {
    return <EmptyState icon={Lock} title="No requests" description="Access requests from other members will show up here." />;
  }

  const respond = async (request: AccessRequest, accept: boolean) => {
    setBusyId(request.id);
    try {
      await onRespond(request, accept);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {items.map((r) => (
        <Card key={r.id} className="flex items-center justify-between gap-3 border-wed-rose/30 p-4">
          <div className="flex min-w-0 items-center gap-3">
            {r.requester.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaVariant(r.requester.photo_url, "sm")} alt={r.requester.name} className="h-10 w-10 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wed-blush text-sm font-semibold text-wed-mulberry">
                {r.requester.name.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-wed-mulberry">{r.requester.name}</p>
              <p className="text-xs text-zinc-500">
                {r.requester.profile_code} · Requested {relativeTime(r.created_at)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge variant={REQUEST_STATUS_VARIANT[r.status]}>{REQUEST_STATUS_LABEL[r.status]}</Badge>
            {r.status === "pending" && (
              <>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => respond(r, true)}
                  className="inline-flex items-center gap-1 rounded-full border border-wed-rose/50 px-3 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush disabled:opacity-50"
                >
                  <Check className="h-3 w-3" /> Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => respond(r, false)}
                  className="inline-flex items-center gap-1 rounded-full border border-wed-rose/50 px-3 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush disabled:opacity-50"
                >
                  <X className="h-3 w-3" /> Decline
                </button>
              </>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}

const PHOTO_STATUS: Record<ProfilePhoto["status"], { label: string; variant: "warning" | "success" | "danger" }> = {
  pending_review: { label: "Awaiting approval", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
};

export default function PhotosHoroscopePage() {
  // Preview Horoscope is available to every signed-in member (their own
  // data only, resolved server-side from the JWT - see preview/page.tsx).
  // Edit Horoscope Template is Admin/Super Admin only, same admin/super_admin
  // check used by AdminGuard, gating the client-side entry point only -
  // the template write/reset endpoints are already server-side permission-
  // and role-gated (see services/horoscope-service/app/api.py).
  const isAdmin = useAuthStore((state) => hasAdminRole(state.user));
  const setStoreProfile = useAuthStore((state) => state.setProfile);

  const [profile, setProfile] = React.useState<ApiProfile | null>(null);
  const [stats, setStats] = React.useState<MediaStats | null>(null);
  const [photos, setPhotos] = React.useState<ProfilePhoto[]>([]);
  const [requests, setRequests] = React.useState<AccessRequest[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState(0);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const [photoProgress, setPhotoProgress] = React.useState<UploadProgress | null>(null);
  const [uploadingHoroscope, setUploadingHoroscope] = React.useState(false);
  const [horoscopeProgress, setHoroscopeProgress] = React.useState<UploadProgress | null>(null);
  const [photoBusyId, setPhotoBusyId] = React.useState<string | null>(null);
  const [savingPrivacy, setSavingPrivacy] = React.useState<string | null>(null);
  const photoInputRef = React.useRef<HTMLInputElement>(null);
  const horoscopeInputRef = React.useRef<HTMLInputElement>(null);

  const applyProfile = React.useCallback(
    (p: ApiProfile) => {
      setProfile(p);
      setStoreProfile(p);
    },
    [setStoreProfile],
  );

  const refreshStats = React.useCallback(() => {
    getMyMediaStats().then(setStats).catch(() => undefined);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([getMyProfile(), getMyMediaStats(), listMyPhotos(), listMyAccessRequests({ direction: "received" })])
      .then(([p, s, ph, rq]) => {
        if (cancelled) return;
        setProfile(p);
        setStoreProfile(p);
        setStats(s);
        setPhotos(ph);
        setRequests(rq);
        setLoadError(null);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(extractApiErrorMessage(error, "Could not load your photos and horoscope"));
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken, setStoreProfile]);

  const photoRequests = requests.filter((r) => r.kind === "photo");
  const horoscopeRequests = requests.filter((r) => r.kind === "horoscope");

  const respond = async (request: AccessRequest, accept: boolean) => {
    try {
      const updated = await respondToAccessRequest(request.id, accept);
      setRequests((list) => list.map((r) => (r.id === updated.id ? updated : r)));
      toast.success(accept ? `${request.requester.name} can now view your ${request.kind}` : "Request declined");
      refreshStats();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not update the request"));
    }
  };

  const onPickPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error("Please choose a JPEG, PNG, WEBP or HEIC photo");
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error("Photos must be 25MB or smaller");
      return;
    }
    setUploadingPhoto(true);
    setPhotoProgress({ stage: "compressing", percent: 1 });
    try {
      const { photo } = await uploadMedia(file, "gallery_photo", { onProgress: setPhotoProgress });
      if (photo) setPhotos((list) => [...list, photo]);
      toast.success("Photo uploaded in HD - it will be visible to others once an admin approves it");
      refreshStats();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not upload the photo"));
    } finally {
      setUploadingPhoto(false);
      setPhotoProgress(null);
    }
  };

  const makePrimary = async (photo: ProfilePhoto) => {
    setPhotoBusyId(photo.id);
    try {
      await setMyPrimaryPhoto(photo.id);
      setPhotos(await listMyPhotos());
      applyProfile(await getMyProfile());
      toast.success("Primary photo updated");
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not update the primary photo"));
    } finally {
      setPhotoBusyId(null);
    }
  };

  const removePhoto = async (photo: ProfilePhoto) => {
    if (!window.confirm("Remove this photo from your gallery?")) return;
    setPhotoBusyId(photo.id);
    try {
      await deleteMyPhoto(photo.id);
      setPhotos(await listMyPhotos());
      applyProfile(await getMyProfile());
      toast.success("Photo removed");
      refreshStats();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not remove the photo"));
    } finally {
      setPhotoBusyId(null);
    }
  };

  const onPickHoroscope = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please choose a PDF or an image of your horoscope");
      return;
    }
    if (file.size > MAX_HOROSCOPE_BYTES) {
      toast.error("Horoscope files must be 8MB or smaller");
      return;
    }
    setUploadingHoroscope(true);
    setHoroscopeProgress({ stage: "uploading", percent: 1 });
    try {
      const { profile: updated } = await uploadMedia(file, "horoscope", { onProgress: setHoroscopeProgress });
      if (updated) applyProfile(updated);
      toast.success("Horoscope uploaded");
      refreshStats();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not upload the horoscope"));
    } finally {
      setUploadingHoroscope(false);
      setHoroscopeProgress(null);
    }
  };

  const removeHoroscope = async () => {
    if (!window.confirm("Remove your uploaded horoscope?")) return;
    setUploadingHoroscope(true);
    try {
      applyProfile(await removeMyHoroscope());
      toast.success("Horoscope removed");
      refreshStats();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not remove the horoscope"));
    } finally {
      setUploadingHoroscope(false);
    }
  };

  const savePrivacy = async (
    key: "show_photos_to" | "hide_from_community" | "horoscope_requires_approval",
    value: ApiProfile["show_photos_to"] | boolean,
  ) => {
    if (!profile) return;
    setSavingPrivacy(key);
    try {
      applyProfile(await updateMyProfile({ [key]: value }));
      toast.success("Privacy setting saved");
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not save the privacy setting"));
    } finally {
      setSavingPrivacy(null);
    }
  };

  const header = (
    <ModuleHeader icon={Camera} title="Photo & Horoscope" description="Manage access requests, complete your uploads, and control your privacy.">
      <Link
        href="/dashboard/photos-horoscope/preview"
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-wed-flamingo px-4 text-sm font-semibold text-white hover:bg-wed-raspberry"
      >
        <Sparkles className="h-4 w-4" />
        Preview Horoscope
      </Link>
      {isAdmin && (
        <Link
          href="/admin/horoscope-template"
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-wed-rose/50 px-4 text-sm font-medium text-wed-mulberry hover:bg-wed-blush"
        >
          <Palette className="h-4 w-4" />
          Edit Horoscope Template
        </Link>
      )}
    </ModuleHeader>
  );

  if (loadError) {
    return (
      <>
        {header}
        <Card className="border-wed-rose/30 shadow-none">
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <ShieldAlert className="h-6 w-6 text-wed-rose" />
            <p className="text-sm text-zinc-500">{loadError}</p>
            <Button variant="outline" onClick={() => setReloadToken((n) => n + 1)}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </>
    );
  }

  if (!profile || !stats) {
    return (
      <>
        {header}
        <div className="flex flex-1 items-center justify-center py-20">
          <Loader2 className="h-5 w-5 animate-spin text-wed-rose" />
        </div>
      </>
    );
  }

  const privacyItems = [
    {
      key: "show_photos_to" as const,
      icon: Eye,
      label: "Show photos to all members",
      desc: "Turn off to restrict photos to accepted interests and approved photo requests only",
      checked: profile.show_photos_to === "everyone",
      onChange: (checked: boolean) => savePrivacy("show_photos_to", checked ? "everyone" : "accepted_interests"),
    },
    {
      key: "hide_from_community" as const,
      icon: EyeOff,
      label: "Hide profile from my community",
      desc: "Prevent members from your own community from finding you in search and matches",
      checked: profile.hide_from_community,
      onChange: (checked: boolean) => savePrivacy("hide_from_community", checked),
    },
    {
      key: "horoscope_requires_approval" as const,
      icon: Lock,
      label: "Require approval for horoscope access",
      desc: "Members must request access before viewing your horoscope details",
      checked: profile.horoscope_requires_approval,
      onChange: (checked: boolean) => savePrivacy("horoscope_requires_approval", checked),
    },
  ];

  return (
    <>
      {header}

      <StatTileRow>
        <StatTile icon={Camera} label="Photo Requests" value={stats.photo_requests_pending} />
        <StatTile icon={Sparkles} label="Horoscope Requests" value={stats.horoscope_requests_pending} />
        <StatTile icon={Upload} label="Photos Uploaded" value={`${stats.photos_uploaded} / ${stats.photos_limit}`} />
        <StatTile icon={Gem} label="Horoscope" value={stats.horoscope_uploaded ? "Uploaded" : "Not uploaded"} />
      </StatTileRow>

      <Tabs defaultValue="photo-requests">
        <TabsList>
          <TabsTrigger value="photo-requests">Photo Requests</TabsTrigger>
          <TabsTrigger value="horoscope-requests">Horoscope Requests</TabsTrigger>
          <TabsTrigger value="upload-photo">My Photos</TabsTrigger>
          <TabsTrigger value="upload-horoscope">Horoscope</TabsTrigger>
          <TabsTrigger value="privacy">Privacy Controls</TabsTrigger>
        </TabsList>

        <TabsContent value="photo-requests">
          <RequestList items={photoRequests} onRespond={respond} />
        </TabsContent>
        <TabsContent value="horoscope-requests">
          <div className="mb-3 flex justify-end">
            <Link
              href="/dashboard/photos-horoscope/preview"
              className="inline-flex items-center gap-1.5 rounded-full bg-wed-flamingo px-4 py-2 text-xs font-semibold text-white hover:bg-wed-raspberry"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Preview Horoscope
            </Link>
          </div>
          <RequestList items={horoscopeRequests} onRespond={respond} />
        </TabsContent>

        <TabsContent value="upload-photo">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col gap-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-wed-mulberry">
                    You&apos;ve uploaded {photos.length} of {stats.photos_limit} photos
                  </p>
                  <p className="text-xs text-zinc-500">
                    JPEG, PNG, WEBP or HEIC. Photos are optimised to HD automatically and stored privately. New photos are
                    reviewed by our team before other members can see them.
                  </p>
                </div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  className="hidden"
                  onChange={onPickPhoto}
                />
                <Button onClick={() => photoInputRef.current?.click()} disabled={uploadingPhoto || photos.length >= stats.photos_limit}>
                  {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploadingPhoto ? "Uploading…" : "Upload Photo"}
                </Button>
              </div>

              {photoProgress && <UploadProgressBar progress={photoProgress} />}

              {photos.length === 0 ? (
                <EmptyState
                  icon={Camera}
                  title="No photos yet"
                  description="Profiles with clear photos get many more responses. Add your first photo to stand out."
                />
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {photos.map((photo) => {
                    const status = PHOTO_STATUS[photo.status];
                    return (
                      <div key={photo.id} className="group relative overflow-hidden rounded-2xl border border-wed-rose/30 bg-wed-blush/30">
                        <SmartImage
                          src={photo.url}
                          alt="Your photo"
                          sizes="(max-width: 640px) 50vw, 25vw"
                          className="aspect-[3/4] w-full"
                          onExpired={() => listMyPhotos().then(setPhotos).catch(() => undefined)}
                        />
                        <div className="absolute left-2 top-2 flex flex-col gap-1">
                          <Badge variant={status.variant}>{status.label}</Badge>
                          {photo.is_primary && (
                            <Badge variant="default">
                              <Star className="h-3 w-3" /> Primary
                            </Badge>
                          )}
                        </div>
                        {photo.status === "rejected" && photo.rejection_reason && (
                          <p className="absolute inset-x-0 bottom-10 bg-white/90 px-2 py-1 text-[11px] text-rose-700">{photo.rejection_reason}</p>
                        )}
                        <div className="flex items-center justify-between gap-1 p-2">
                          <button
                            type="button"
                            disabled={photo.is_primary || photoBusyId === photo.id}
                            onClick={() => makePrimary(photo)}
                            className="text-xs font-medium text-wed-flamingo hover:underline disabled:text-zinc-400 disabled:no-underline"
                          >
                            {photo.is_primary ? "Primary photo" : "Set as primary"}
                          </button>
                          <button
                            type="button"
                            disabled={photoBusyId === photo.id}
                            onClick={() => removePhoto(photo)}
                            className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-rose-600 disabled:opacity-50"
                            aria-label="Remove photo"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upload-horoscope">
          <Card className="border-wed-rose/30 border-dashed">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <Sparkles className="h-8 w-8 text-wed-rose" />
              {profile.horoscope_pdf_url ? (
                <>
                  <p className="text-sm font-medium text-wed-mulberry">Your horoscope is uploaded</p>
                  <a
                    href={profile.horoscope_pdf_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-wed-flamingo hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5" /> View uploaded horoscope
                  </a>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-wed-mulberry">No horoscope uploaded yet</p>
                  <p className="max-w-sm text-xs text-zinc-500">
                    Upload a horoscope PDF or image, and keep your birth details (time, place, rasi, nakshatra) updated on My Profile
                    for better compatibility matching.
                  </p>
                </>
              )}
              <input ref={horoscopeInputRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={onPickHoroscope} />
              {horoscopeProgress && (
                <div className="w-full max-w-sm">
                  <UploadProgressBar progress={horoscopeProgress} />
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button onClick={() => horoscopeInputRef.current?.click()} disabled={uploadingHoroscope}>
                  {uploadingHoroscope ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {profile.horoscope_pdf_url ? "Replace Horoscope" : "Upload Horoscope"}
                </Button>
                {profile.horoscope_pdf_url && (
                  <Button variant="outline" onClick={removeHoroscope} disabled={uploadingHoroscope}>
                    <Trash2 className="h-4 w-4" /> Remove
                  </Button>
                )}
                <Link
                  href="/dashboard/photos-horoscope/preview"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-wed-rose/50 px-6 text-sm font-medium text-wed-mulberry hover:bg-wed-blush"
                >
                  <Sparkles className="h-4 w-4" />
                  Preview Horoscope
                </Link>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy">
          <Card className="border-wed-rose/30">
            <CardContent className="flex flex-col divide-y divide-wed-rose/15 p-0">
              {privacyItems.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <item.icon className="h-4 w-4 text-wed-flamingo" />
                    <div>
                      <p className="text-sm font-medium text-wed-brown">{item.label}</p>
                      <p className="text-xs text-zinc-500">{item.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {savingPrivacy === item.key && <Loader2 className="h-3.5 w-3.5 animate-spin text-wed-rose" />}
                    <Switch
                      checked={item.checked}
                      disabled={savingPrivacy !== null}
                      onChange={(e) => item.onChange(e.target.checked)}
                      aria-label={item.label}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
