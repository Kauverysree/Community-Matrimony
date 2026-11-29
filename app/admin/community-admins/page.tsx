"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Search, MapPin, ShieldCheck } from "lucide-react";

import { useAuthStore } from "@/lib/stores/auth-store";
import { extractApiErrorMessage } from "@/lib/api/client";
import {
  createCommunityAdmin,
  deleteCommunityAdmin,
  listCommunityAdmins,
  setCommunityAdminActive,
  type CommunityAdminUser,
} from "@/lib/api/community-admins";
import {
  listCommunities,
  listSubCommunities,
  type CommunityMaster,
  type SubCommunityMaster,
} from "@/lib/api/community-master";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Avatar } from "@/components/ui/avatar";

// Stable reference for the "no roles yet" case - an inline `?? []` fallback
// in a Zustand selector allocates a new array on every store read, which
// breaks useSyncExternalStore's requirement that getSnapshot return a
// referentially stable value when nothing changed.
const NO_ROLES: string[] = [];
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";

const PERMISSION_LIST = [
  "Create/Edit Bride Profiles",
  "Create/Edit Groom Profiles",
  "Approve or Reject Profiles",
  "View Dashboard & Reports for their own community/district only",
];

function CreateAdminForm({
  onCreated,
  onCancel,
}: {
  onCreated: (admin: CommunityAdminUser) => void;
  onCancel: () => void;
}) {
  const [fullName, setFullName] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [religion, setReligion] = React.useState("");
  const [communityId, setCommunityId] = React.useState("");
  const [subCommunityId, setSubCommunityId] = React.useState("");
  const [district, setDistrict] = React.useState("");
  const [place, setPlace] = React.useState("");
  const [officeCode, setOfficeCode] = React.useState("");
  const [officeName, setOfficeName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Community/Sub Community dropdowns are backed by the real `communities` /
  // `sub_communities` PostgreSQL tables (see lib/api/community-master.ts) -
  // no hardcoded options. Sub Community is a dependent dropdown: it only
  // loads once a Community is selected, and only shows that community's rows.
  const [communities, setCommunities] = React.useState<CommunityMaster[]>([]);
  const [communitiesLoading, setCommunitiesLoading] = React.useState(true);
  const [communitiesError, setCommunitiesError] = React.useState<string | null>(null);
  const [subCommunities, setSubCommunities] = React.useState<SubCommunityMaster[]>([]);
  const [subCommunitiesLoading, setSubCommunitiesLoading] = React.useState(false);
  const [subCommunitiesError, setSubCommunitiesError] = React.useState<string | null>(null);

  const loadCommunities = React.useCallback(async () => {
    setCommunitiesLoading(true);
    setCommunitiesError(null);
    try {
      setCommunities(await listCommunities());
    } catch (err) {
      setCommunitiesError(extractApiErrorMessage(err, "Could not load communities"));
    } finally {
      setCommunitiesLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  const religions = React.useMemo(
    () => Array.from(new Set(communities.map((c) => c.religion))).sort(),
    [communities],
  );
  const communitiesForReligion = React.useMemo(
    () => communities.filter((c) => c.religion === religion),
    [communities, religion],
  );

  React.useEffect(() => {
    if (!communityId) {
      setSubCommunities([]);
      setSubCommunityId("");
      return;
    }
    let cancelled = false;
    setSubCommunitiesLoading(true);
    setSubCommunitiesError(null);
    setSubCommunityId("");
    listSubCommunities(communityId)
      .then((rows) => {
        if (!cancelled) setSubCommunities(rows);
      })
      .catch((err) => {
        if (!cancelled) setSubCommunitiesError(extractApiErrorMessage(err, "Could not load sub-communities"));
      })
      .finally(() => {
        if (!cancelled) setSubCommunitiesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [communityId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const community = communities.find((c) => c.id === communityId);
    const subCommunity = subCommunities.find((s) => s.id === subCommunityId);
    if (!community || !subCommunity) {
      setError("Select a Community and Sub Community");
      return;
    }
    setSubmitting(true);
    try {
      const admin = await createCommunityAdmin({
        full_name: fullName,
        username,
        email,
        password,
        phone: phone || undefined,
        religion,
        community: community.name,
        sub_community: subCommunity.name,
        district,
        place,
        office_code: officeCode || undefined,
        office_name: officeName || undefined,
      });
      toast.success(`Community Admin created for ${admin.email}`);
      onCreated(admin);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Could not create Community Admin"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Full Name" required>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </FormField>
        <FormField label="Username" required>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Email Address" required>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </FormField>
        <FormField label="Mobile Number">
          <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </FormField>
      </div>
      {communitiesError && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {communitiesError}{" "}
          <button type="button" className="underline" onClick={() => loadCommunities()}>Retry</button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField label="Religion" required>
          <Select
            value={religion}
            onChange={(e) => {
              setReligion(e.target.value);
              setCommunityId("");
            }}
            required
            disabled={communitiesLoading}
          >
            <option value="" disabled>{communitiesLoading ? "Loading…" : "Select religion"}</option>
            {religions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Community" required>
          <Select
            value={communityId}
            onChange={(e) => setCommunityId(e.target.value)}
            required
            disabled={!religion || communitiesLoading}
          >
            <option value="" disabled>{religion ? "Select community" : "Select religion first"}</option>
            {communitiesForReligion.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Sub Community" required>
          <Select
            value={subCommunityId}
            onChange={(e) => setSubCommunityId(e.target.value)}
            required
            disabled={!communityId || subCommunitiesLoading}
          >
            <option value="" disabled>
              {!communityId ? "Select community first" : subCommunitiesLoading ? "Loading…" : "Select sub community"}
            </option>
            {subCommunities.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
          {subCommunitiesError && <p className="mt-1 text-xs text-rose-600">{subCommunitiesError}</p>}
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="District" required>
          <Input placeholder="e.g. Coimbatore" value={district} onChange={(e) => setDistrict(e.target.value)} required />
        </FormField>
        <FormField label="Place" required>
          <Input placeholder="e.g. Sulur" value={place} onChange={(e) => setPlace(e.target.value)} required />
        </FormField>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Office Code">
          <Input value={officeCode} onChange={(e) => setOfficeCode(e.target.value)} />
        </FormField>
        <FormField label="Office Name">
          <Input value={officeName} onChange={(e) => setOfficeName(e.target.value)} />
        </FormField>
      </div>
      <FormField label="Password" required>
        <Input type="password" placeholder="Set a password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={submitting}>{submitting ? "Creating…" : "Create Admin"}</Button>
      </DialogFooter>
    </form>
  );
}

export default function CommunityAdminsPage() {
  const router = useRouter();
  // AdminGuard (app/admin/layout.tsx) only requires the "admin" role; this
  // page additionally requires "super_admin" - a plain admin who navigates
  // here directly (e.g. via URL) is bounced to the dashboard the same way
  // AdminGuard bounces a non-admin.
  const roles = useAuthStore((state) => state.user?.roles ?? NO_ROLES);
  const isSuperAdmin = roles.includes("super_admin");

  React.useEffect(() => {
    if (!isSuperAdmin) router.replace("/admin");
  }, [isSuperAdmin, router]);

  const [admins, setAdmins] = React.useState<CommunityAdminUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setAdmins(await listCommunityAdmins());
    } catch (err) {
      setLoadError(extractApiErrorMessage(err, "Could not load Community Admins"));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (isSuperAdmin) load();
  }, [isSuperAdmin, load]);

  const filtered = React.useMemo(
    () =>
      admins.filter((a) =>
        `${a.email} ${a.community ?? ""} ${a.district ?? ""} ${a.place ?? ""}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [admins, search],
  );

  const toggleStatus = async (admin: CommunityAdminUser) => {
    try {
      const updated = await setCommunityAdminActive(admin.id, !admin.is_active);
      setAdmins((prev) => prev.map((a) => (a.id === admin.id ? updated : a)));
      toast.success("Status updated");
    } catch (err) {
      toast.error(extractApiErrorMessage(err, "Could not update status"));
    }
  };

  const remove = async (admin: CommunityAdminUser) => {
    try {
      await deleteCommunityAdmin(admin.id);
      setAdmins((prev) => prev.filter((a) => a.id !== admin.id));
      toast.success("Community Admin deleted");
    } catch (err) {
      toast.error(extractApiErrorMessage(err, "Could not delete Community Admin"));
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <span className="text-sm text-zinc-500">Redirecting…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Community Admin Management" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-section">Community Admin Management</h1>
          <p className="text-muted">
            Create admins scoped to a single community, district, and place.
          </p>
        </div>
        <Button size="sm" onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" /> Create Community Admin
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search email, community, district…" className="pl-9" />
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-admin-border bg-admin-surface-2/60 text-[11px] uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-3 py-3">Community</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-zinc-400">Loading…</td></tr>
                )}
                {!loading && loadError && (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-sm text-rose-600">
                      {loadError} <button className="underline" onClick={() => load()}>Retry</button>
                    </td>
                  </tr>
                )}
                {!loading && !loadError && filtered.map((a) => (
                  <tr key={a.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar alt={a.full_name ?? a.email} size={34} />
                        <span>
                          <span className="block font-medium text-zinc-800 dark:text-zinc-100">{a.full_name ?? a.email}</span>
                          <span className="block text-xs text-zinc-400">{a.email}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">
                      {a.community}
                      {a.sub_community && <span className="block text-xs text-zinc-400">{a.sub_community}</span>}
                    </td>
                    <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-zinc-400" /> {a.place}, {a.district}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <Switch checked={a.is_active} onChange={() => toggleStatus(a)} />
                        <Badge variant={a.is_active ? "success" : "secondary"}>{a.is_active ? "active" : "inactive"}</Badge>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button onClick={() => remove(a)} className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && !loadError && filtered.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-zinc-400">No records found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-3 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
              <ShieldCheck className="h-4 w-4 text-admin-primary" /> What a Community Admin can access
            </p>
            <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
              {PERMISSION_LIST.map((perm) => (
                <p key={perm} className="text-muted">• {perm}</p>
              ))}
            </div>
            <p className="text-xs text-zinc-400">
              Profile access is filtered server-side by their assigned Community and District (see
              services/auth-service ProfileService) - they can never view or modify another community&apos;s profiles,
              including by guessing a profile ID directly.
            </p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Community Admin</DialogTitle>
            <DialogDescription>
              Scoped to a single community, district, and place - they&apos;ll only ever see their own members.
            </DialogDescription>
          </DialogHeader>
          <CreateAdminForm
            onCreated={(admin) => {
              setAdmins((prev) => [admin, ...prev]);
              setDialogOpen(false);
            }}
            onCancel={() => setDialogOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
