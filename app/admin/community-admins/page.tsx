"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search, MapPin, Building2, ShieldCheck } from "lucide-react";

import { COMMUNITY_ADMINS, COMMUNITY_ADMIN_AUDIT_LOG, type CommunityAdmin } from "@/lib/admin/community-admins-data";
import { RELIGION_MASTER } from "@/lib/admin/community-master-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Avatar } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { FileUploadField } from "@/components/admin/uploads/FileUploadField";

const STATES = ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra"];

const PERMISSION_LIST = [
  "Create/Edit Bride Profiles",
  "Create/Edit Groom Profiles",
  "Approve or Reject Profiles",
  "Verify Documents",
  "View Payments for their members",
  "Manage Subscription Status",
  "Manage Photos, Horoscope, Bio Data & Documents",
  "View Dashboard & Reports for their own office only",
];

function AdminForm({ admin }: { admin?: CommunityAdmin }) {
  const [religionId, setReligionId] = React.useState(() => RELIGION_MASTER.find((r) => r.name === admin?.religion)?.id ?? RELIGION_MASTER[0].id);
  const religion = RELIGION_MASTER.find((r) => r.id === religionId) ?? RELIGION_MASTER[0];
  const [communityId, setCommunityId] = React.useState(() => religion.communities.find((c) => c.name === admin?.community)?.id ?? religion.communities[0]?.id ?? "");
  const community = religion.communities.find((c) => c.id === communityId);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Full Name" required><Input defaultValue={admin?.fullName} required /></FormField>
        <FormField label="Email Address" required><Input type="email" defaultValue={admin?.email} required /></FormField>
        <FormField label="Mobile Number" required><Input type="tel" defaultValue={admin?.mobile} required /></FormField>
        <FormField label="Status">
          <div className="flex h-10 items-center gap-2">
            <Switch defaultChecked={admin ? admin.status === "active" : true} />
            <span className="text-sm text-zinc-600 dark:text-zinc-300">Active</span>
          </div>
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField label="Religion" required>
          <Select
            value={religionId}
            onChange={(e) => {
              setReligionId(e.target.value);
              const first = RELIGION_MASTER.find((r) => r.id === e.target.value)?.communities[0];
              setCommunityId(first?.id ?? "");
            }}
          >
            {RELIGION_MASTER.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Community / Caste" required>
          <Select value={communityId} onChange={(e) => setCommunityId(e.target.value)}>
            {religion.communities.length === 0 && <option value="">—</option>}
            {religion.communities.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Sub Community">
          <Select defaultValue={admin?.subCommunity}>
            {(community?.subCommunities.length ?? 0) === 0 && <option value="">—</option>}
            {community?.subCommunities.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField label="State" required>
          <Select defaultValue={admin?.state}>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
        </FormField>
        <FormField label="District" required><Input defaultValue={admin?.district} required /></FormField>
        <FormField label="City" required><Input defaultValue={admin?.city} required /></FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Office Code" required>
          <Input defaultValue={admin?.officeCode} placeholder="e.g. CHN001" required />
        </FormField>
        <FormField label="Office Name" required><Input defaultValue={admin?.officeName} required /></FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Username" required><Input defaultValue={admin?.username} required /></FormField>
        <FormField label="Password" required={!admin}>
          <Input type="password" placeholder={admin ? "Leave blank to keep unchanged" : "Set a password"} />
        </FormField>
      </div>

      <FileUploadField label="Profile Photo" accept="image/*" />
    </div>
  );
}

export default function CommunityAdminsPage() {
  const [admins, setAdmins] = React.useState<CommunityAdmin[]>(COMMUNITY_ADMINS);
  const [search, setSearch] = React.useState("");
  const [dialogState, setDialogState] = React.useState<"create" | CommunityAdmin | null>(null);

  const filtered = admins.filter((a) =>
    `${a.fullName} ${a.officeCode} ${a.officeName} ${a.city}`.toLowerCase().includes(search.toLowerCase()),
  );

  const toggleStatus = (id: string) => {
    setAdmins((prev) => prev.map((a) => (a.id === id ? { ...a, status: a.status === "active" ? "inactive" : "active" } : a)));
    toast.success("Status updated");
  };

  const remove = (id: string) => {
    setAdmins((prev) => prev.filter((a) => a.id !== id));
    toast.success("Community Admin deleted");
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success(dialogState === "create" ? "Community Admin created" : "Community Admin updated");
    setDialogState(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Community Admin Management" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Community Admin Management</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Create office-level admins scoped to a religion, community, and office code.
          </p>
        </div>
        <Button size="sm" onClick={() => setDialogState("create")}>
          <Plus className="h-4 w-4" /> Create Community Admin
        </Button>
      </div>

      <Tabs defaultValue="admins">
        <TabsList>
          <TabsTrigger value="admins">Community Admins</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="admins">
          <div className="flex flex-col gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search admin, office, city…" className="pl-9" />
            </div>

            <Card className="overflow-hidden">
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="border-b border-admin-border bg-admin-surface-2/60 text-[11px] uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-4 py-3">Admin</th>
                      <th className="px-3 py-3">Scope</th>
                      <th className="px-3 py-3">Office</th>
                      <th className="px-3 py-3">Location</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((a) => (
                      <tr key={a.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar alt={a.fullName} size={34} />
                            <span>
                              <span className="block font-medium text-zinc-800 dark:text-zinc-100">{a.fullName}</span>
                              <span className="block text-xs text-zinc-400">{a.email}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">
                          {a.religion} · {a.community}
                          <span className="block text-xs text-zinc-400">{a.subCommunity}</span>
                        </td>
                        <td className="px-3 py-3">
                          <span className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200">
                            <Building2 className="h-3.5 w-3.5 text-admin-primary" /> {a.officeCode}
                          </span>
                          <span className="block text-xs text-zinc-400">{a.officeName}</span>
                        </td>
                        <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-zinc-400" /> {a.city}, {a.state}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <Switch checked={a.status === "active"} onChange={() => toggleStatus(a.id)} />
                            <Badge variant={a.status === "active" ? "success" : "secondary"}>{a.status}</Badge>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button onClick={() => setDialogState(a)} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => remove(a.id)} className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-zinc-400">No community admins found.</td></tr>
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
                    <p key={perm} className="text-sm text-zinc-500 dark:text-zinc-400">• {perm}</p>
                  ))}
                </div>
                <p className="text-xs text-zinc-400">
                  All data — members, dashboards, searches, reports, exports — is automatically filtered by their assigned
                  Religion, Community, Sub Community, Office Code, and City. They can never view or modify another
                  office&apos;s data.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardContent className="flex flex-col gap-3 p-5">
              {COMMUNITY_ADMIN_AUDIT_LOG.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-3 border-b border-admin-border pb-3 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
                      {entry.adminName} <span className="text-zinc-400">· {entry.officeCode}</span>
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{entry.detail}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge variant="outline">{entry.action}</Badge>
                    <p className="mt-1 text-[11px] text-zinc-400">{entry.timestamp}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={!!dialogState} onOpenChange={(v) => !v && setDialogState(null)}>
        {dialogState && (
          <DialogContent onClose={() => setDialogState(null)} className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{dialogState === "create" ? "Create Community Admin" : "Edit Community Admin"}</DialogTitle>
              <DialogDescription>
                Scoped to a single religion, community, sub community, and office code — they&apos;ll only ever see their own members.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={save} className="flex flex-col gap-4">
              <AdminForm admin={dialogState === "create" ? undefined : dialogState} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogState(null)}>Cancel</Button>
                <Button type="submit">{dialogState === "create" ? "Create Admin" : "Save Changes"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
