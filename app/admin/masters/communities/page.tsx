"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, ChevronDown, Trash2, X, Search, Landmark, Upload, FileSpreadsheet, Download } from "lucide-react";

import {
  listCommunities,
  listSubCommunities,
  createCommunity,
  deleteCommunity,
  createSubCommunity,
  deleteSubCommunity,
  type CommunityMaster,
  type SubCommunityMaster,
} from "@/lib/api/community-master";
import { extractApiErrorMessage } from "@/lib/api/client";
import { downloadCommunityTemplate, parseCommunityWorkbook, type CommunityBulkRow } from "@/lib/admin/community-bulk-upload";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";

type DialogState =
  | { kind: "religion" }
  | { kind: "community"; religion: string }
  | { kind: "sub"; communityId: string }
  | null;

export default function CommunitiesMasterPage() {
  const [communities, setCommunities] = React.useState<CommunityMaster[]>([]);
  // Religions with zero communities so far exist only client-side until the
  // first community is created under them - the schema has no standalone
  // "religion" table (see app/models/community_master.py), so a bare religion
  // isn't persistable on its own.
  const [draftReligions, setDraftReligions] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [subCommunitiesByCommunity, setSubCommunitiesByCommunity] = React.useState<Record<string, SubCommunityMaster[]>>({});
  const [loadingSubsFor, setLoadingSubsFor] = React.useState<string | null>(null);
  const [activeReligion, setActiveReligion] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [search, setSearch] = React.useState("");
  const [dialog, setDialog] = React.useState<DialogState>(null);
  const [inputValue, setInputValue] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = React.useState(false);
  const [bulkFile, setBulkFile] = React.useState<File | null>(null);
  const [isImporting, setIsImporting] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const loadCommunities = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await listCommunities();
      setCommunities(data);
      setActiveReligion((current) => current ?? data[0]?.religion ?? null);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not load community master data"));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  const religionNames = React.useMemo(() => {
    const fromServer = Array.from(new Set(communities.map((c) => c.religion)));
    const draftsOnly = draftReligions.filter((r) => !fromServer.includes(r));
    return [...fromServer, ...draftsOnly].sort((a, b) => a.localeCompare(b));
  }, [communities, draftReligions]);

  const currentReligion = activeReligion ?? religionNames[0] ?? null;

  const communitiesInReligion = React.useMemo(
    () => communities.filter((c) => c.religion === currentReligion),
    [communities, currentReligion],
  );

  const filteredCommunities = React.useMemo(
    () =>
      communitiesInReligion.filter((c) => {
        if (!search) return true;
        const q = search.toLowerCase();
        if (c.name.toLowerCase().includes(q)) return true;
        return (subCommunitiesByCommunity[c.id] ?? []).some((s) => s.name.toLowerCase().includes(q));
      }),
    [communitiesInReligion, search, subCommunitiesByCommunity],
  );

  const toggleExpanded = async (community: CommunityMaster) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(community.id)) next.delete(community.id);
      else next.add(community.id);
      return next;
    });
    if (!subCommunitiesByCommunity[community.id]) {
      setLoadingSubsFor(community.id);
      try {
        const subs = await listSubCommunities(community.id);
        setSubCommunitiesByCommunity((prev) => ({ ...prev, [community.id]: subs }));
      } catch (error) {
        toast.error(extractApiErrorMessage(error, "Could not load sub-communities"));
      } finally {
        setLoadingSubsFor(null);
      }
    }
  };

  const openDialog = (state: DialogState) => {
    setInputValue("");
    setDialog(state);
  };

  const submitDialog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog || !inputValue.trim()) return;
    const name = inputValue.trim();
    setIsSaving(true);
    try {
      if (dialog.kind === "religion") {
        setDraftReligions((prev) => (prev.includes(name) ? prev : [...prev, name]));
        setActiveReligion(name);
        toast.success(`"${name}" religion added - add a community under it to save it`);
      } else if (dialog.kind === "community") {
        const created = await createCommunity(dialog.religion, name);
        setCommunities((prev) => [...prev, created]);
        setDraftReligions((prev) => prev.filter((r) => r !== dialog.religion));
        toast.success(`"${created.name}" community added`);
      } else if (dialog.kind === "sub") {
        const created = await createSubCommunity(dialog.communityId, name);
        setSubCommunitiesByCommunity((prev) => ({
          ...prev,
          [dialog.communityId]: [...(prev[dialog.communityId] ?? []), created],
        }));
        toast.success(`"${created.name}" sub-community added`);
      }
      setDialog(null);
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not save this entry"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkImport = async () => {
    if (!bulkFile) return;
    setIsImporting(true);
    try {
      const rows = await parseCommunityWorkbook(bulkFile);
      if (rows.length === 0) {
        toast.error("No valid rows found. Make sure the sheet has Religion and Community columns.");
        return;
      }
      const result = await importCommunityRows(communities, subCommunitiesByCommunity, rows);
      await loadCommunities();
      setSubCommunitiesByCommunity({});
      toast.success(
        `Imported: ${result.addedCommunities} community(ies), ${result.addedSubCommunities} sub-community(ies) added` +
          (result.skippedRows ? `, ${result.skippedRows} row(s) skipped.` : "."),
      );
      setBulkDialogOpen(false);
      setBulkFile(null);
    } catch {
      toast.error("Could not read that file. Please upload a valid .xlsx, .xls, or .csv file.");
    } finally {
      setIsImporting(false);
    }
  };

  const removeCommunity = async (community: CommunityMaster) => {
    const previous = communities;
    setCommunities((prev) => prev.filter((c) => c.id !== community.id));
    try {
      await deleteCommunity(community.id);
      toast.success("Community deleted");
    } catch (error) {
      setCommunities(previous);
      toast.error(extractApiErrorMessage(error, "Could not delete this community"));
    }
  };

  const removeSub = async (communityId: string, sub: SubCommunityMaster) => {
    const previous = subCommunitiesByCommunity[communityId] ?? [];
    setSubCommunitiesByCommunity((prev) => ({ ...prev, [communityId]: previous.filter((s) => s.id !== sub.id) }));
    try {
      await deleteSubCommunity(sub.id);
      toast.success("Sub-community removed");
    } catch (error) {
      setSubCommunitiesByCommunity((prev) => ({ ...prev, [communityId]: previous }));
      toast.error(extractApiErrorMessage(error, "Could not remove this sub-community"));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Community" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="heading-section">Community</h1>
          <p className="text-muted">
            Religion, community/caste, and sub-community master data - all in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setBulkDialogOpen(true)}>
            <Upload className="h-4 w-4" /> Bulk Upload
          </Button>
          <Button size="sm" onClick={() => openDialog({ kind: "religion" })}>
            <Plus className="h-4 w-4" /> Add Religion
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
        <Card className="h-fit lg:sticky lg:top-20">
          <div className="flex flex-col gap-0.5 p-2">
            {religionNames.map((name) => {
              const count = communities.filter((c) => c.religion === name).length;
              return (
                <button
                  key={name}
                  onClick={() => setActiveReligion(name)}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                    name === currentReligion
                      ? "bg-admin-primary text-white"
                      : "text-zinc-600 hover:bg-admin-surface-2 dark:text-zinc-300",
                  )}
                >
                  <span className="truncate">{name}</span>
                  <span
                    className={cn(
                      "ml-2 shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      name === currentReligion ? "bg-white/20" : "bg-admin-surface-2 text-zinc-400",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {religionNames.length === 0 && !loading && (
              <p className="px-3 py-6 text-center text-xs text-zinc-400">No religions yet.</p>
            )}
          </div>
        </Card>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search community…" className="pl-9" />
            </div>
            {currentReligion && (
              <Button size="sm" variant="outline" onClick={() => openDialog({ kind: "community", religion: currentReligion })}>
                <Plus className="h-4 w-4" /> Add Community under {currentReligion}
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            {loading && <p className="py-12 text-center text-sm text-zinc-400">Loading…</p>}
            {!loading && filteredCommunities.map((community) => {
              const isOpen = expanded.has(community.id);
              const subs = subCommunitiesByCommunity[community.id] ?? [];
              return (
                <Card key={community.id} className="overflow-hidden">
                  <button
                    onClick={() => toggleExpanded(community)}
                    className="flex w-full items-center gap-3 p-4 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-admin-primary-light text-admin-primary">
                      <Landmark className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-zinc-800 dark:text-zinc-100">{community.name}</span>
                      <span className="block text-xs text-zinc-400">
                        {loadingSubsFor === community.id ? "Loading…" : `${subs.length} sub-communities`}
                      </span>
                    </span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        removeCommunity(community);
                      }}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-zinc-400 transition-transform", isOpen && "rotate-180")} />
                  </button>

                  {isOpen && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-admin-border px-4 py-3">
                      {subs.map((sub) => (
                        <span
                          key={sub.id}
                          className="flex items-center gap-1.5 rounded-full border border-admin-border bg-admin-surface-2 px-3 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300"
                        >
                          {sub.name}
                          <button
                            onClick={() => removeSub(community.id, sub)}
                            className="text-zinc-400 hover:text-rose-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <button
                        onClick={() => openDialog({ kind: "sub", communityId: community.id })}
                        className="flex items-center gap-1 rounded-full border border-dashed border-admin-primary/50 px-3 py-1 text-xs font-medium text-admin-primary hover:bg-admin-primary-light"
                      >
                        <Plus className="h-3 w-3" /> Add Sub-community
                      </button>
                    </div>
                  )}
                </Card>
              );
            })}
            {!loading && filteredCommunities.length === 0 && (
              <p className="py-12 text-center text-sm text-zinc-400">
                No communities found{currentReligion ? ` under ${currentReligion}` : ""}.
              </p>
            )}
          </div>
        </div>
      </div>

      <Dialog open={!!dialog} onOpenChange={(v) => !v && setDialog(null)}>
        {dialog && (
          <DialogContent onClose={() => setDialog(null)}>
            <DialogHeader>
              <DialogTitle>
                {dialog.kind === "religion" && "Add Religion"}
                {dialog.kind === "community" && "Add Community"}
                {dialog.kind === "sub" && "Add Sub-Community"}
              </DialogTitle>
              <DialogDescription>
                {dialog.kind === "religion" && "Create a new top-level religion entry."}
                {dialog.kind === "community" && `Add a new community/caste under ${dialog.religion}.`}
                {dialog.kind === "sub" && "Add a new sub-community entry."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitDialog} className="flex flex-col gap-4">
              <FormField label="Name" required>
                <Input value={inputValue} onChange={(e) => setInputValue(e.target.value)} autoFocus required />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
                <Button type="submit" disabled={isSaving}>{isSaving ? "Saving…" : "Add"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={bulkDialogOpen} onOpenChange={(v) => { setBulkDialogOpen(v); if (!v) setBulkFile(null); }}>
        <DialogContent onClose={() => setBulkDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>Bulk Upload Communities</DialogTitle>
            <DialogDescription>
              Upload an Excel or CSV file with <strong>Religion</strong>, <strong>Community</strong>, and optional{" "}
              <strong>Sub-Community</strong> columns. Existing entries are matched by name and skipped; new ones are
              added automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={downloadCommunityTemplate}
              className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-admin-primary/50 px-4 py-2.5 text-sm font-medium text-admin-primary hover:bg-admin-primary-light"
            >
              <Download className="h-4 w-4" /> Download sample template
            </button>

            <label
              htmlFor="bulk-upload-file"
              className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-admin-border p-8 text-center hover:border-admin-primary/50 hover:bg-admin-surface-2/50"
            >
              <FileSpreadsheet className="h-8 w-8 text-admin-primary" />
              <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                {bulkFile ? bulkFile.name : "Click to choose a .xlsx, .xls, or .csv file"}
              </span>
              <input
                ref={fileInputRef}
                id="bulk-upload-file"
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => setBulkFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBulkDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="button" disabled={!bulkFile || isImporting} onClick={handleBulkImport}>
                {isImporting ? "Importing…" : "Import"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <div className="flex items-center gap-2 rounded-lg border border-dashed border-admin-border bg-admin-surface-2/40 px-4 py-2.5 text-xs text-zinc-400">
        <Badge variant="outline">Schema</Badge>
        communities (religion, name) → sub_communities (community_id)
      </div>
    </div>
  );
}

// Persists a parsed bulk-upload sheet against the real communities/
// sub_communities tables: creates any (religion, community) pair not already
// present, and any sub-community name not already under its community.
// Existing rows are matched by name (case-insensitive) and left untouched.
async function importCommunityRows(
  existingCommunities: CommunityMaster[],
  existingSubsByCommunity: Record<string, SubCommunityMaster[]>,
  rows: CommunityBulkRow[],
): Promise<{ addedCommunities: number; addedSubCommunities: number; skippedRows: number }> {
  let addedCommunities = 0;
  let addedSubCommunities = 0;
  let skippedRows = 0;

  // Local working copy so repeated rows in the same sheet (e.g. the same
  // community listed twice with different sub-communities) don't each fire a
  // duplicate create call against the API.
  const communityByKey = new Map<string, CommunityMaster>();
  for (const c of existingCommunities) communityByKey.set(`${c.religion.toLowerCase()}::${c.name.toLowerCase()}`, c);
  const subsByCommunity = new Map<string, Set<string>>();
  for (const [communityId, subs] of Object.entries(existingSubsByCommunity)) {
    subsByCommunity.set(communityId, new Set(subs.map((s) => s.name.toLowerCase())));
  }

  for (const row of rows) {
    const religion = row.religion.trim();
    const communityName = row.community.trim();
    if (!religion || !communityName) {
      skippedRows += 1;
      continue;
    }

    const key = `${religion.toLowerCase()}::${communityName.toLowerCase()}`;
    let community = communityByKey.get(key);
    if (!community) {
      community = await createCommunity(religion, communityName);
      communityByKey.set(key, community);
      addedCommunities += 1;
    }

    const subName = row.subCommunity?.trim();
    if (subName) {
      const knownSubs = subsByCommunity.get(community.id) ?? new Set<string>();
      if (!knownSubs.has(subName.toLowerCase())) {
        await createSubCommunity(community.id, subName);
        knownSubs.add(subName.toLowerCase());
        subsByCommunity.set(community.id, knownSubs);
        addedSubCommunities += 1;
      }
    }
  }

  return { addedCommunities, addedSubCommunities, skippedRows };
}
