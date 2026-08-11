"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, ChevronDown, Trash2, X, Search, Landmark, Upload, FileSpreadsheet, Download } from "lucide-react";

import { RELIGION_MASTER, type ReligionSeed, type CommunitySeed } from "@/lib/admin/community-master-data";
import { downloadCommunityTemplate, parseCommunityWorkbook, mergeCommunityRows } from "@/lib/admin/community-bulk-upload";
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
  | { kind: "community"; religionId: string }
  | { kind: "sub"; religionId: string; communityId: string }
  | null;

export default function CommunitiesMasterPage() {
  const [religions, setReligions] = React.useState<ReligionSeed[]>(RELIGION_MASTER);
  const [activeReligionId, setActiveReligionId] = React.useState(RELIGION_MASTER[0].id);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [search, setSearch] = React.useState("");
  const [dialog, setDialog] = React.useState<DialogState>(null);
  const [inputValue, setInputValue] = React.useState("");
  const [bulkDialogOpen, setBulkDialogOpen] = React.useState(false);
  const [bulkFile, setBulkFile] = React.useState<File | null>(null);
  const [isImporting, setIsImporting] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const activeReligion = religions.find((r) => r.id === activeReligionId) ?? religions[0];

  const filteredCommunities = activeReligion.communities.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.subCommunities.some((s) => s.name.toLowerCase().includes(q));
  });

  const toggleExpanded = (communityId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(communityId)) next.delete(communityId);
      else next.add(communityId);
      return next;
    });
  };

  const openDialog = (state: DialogState) => {
    setInputValue("");
    setDialog(state);
  };

  const submitDialog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog || !inputValue.trim()) return;

    if (dialog.kind === "religion") {
      const newReligion: ReligionSeed = { id: `religion-${Date.now()}`, name: inputValue.trim(), communities: [] };
      setReligions((prev) => [...prev, newReligion]);
      setActiveReligionId(newReligion.id);
      toast.success(`"${newReligion.name}" religion added`);
    } else if (dialog.kind === "community") {
      const newCommunity: CommunitySeed = { id: `community-${Date.now()}`, name: inputValue.trim(), subCommunities: [] };
      setReligions((prev) =>
        prev.map((r) => (r.id === dialog.religionId ? { ...r, communities: [...r.communities, newCommunity] } : r)),
      );
      toast.success(`"${newCommunity.name}" community added`);
    } else if (dialog.kind === "sub") {
      const newSub = { id: `sub-${Date.now()}`, name: inputValue.trim() };
      setReligions((prev) =>
        prev.map((r) =>
          r.id === dialog.religionId
            ? {
                ...r,
                communities: r.communities.map((c) =>
                  c.id === dialog.communityId ? { ...c, subCommunities: [...c.subCommunities, newSub] } : c,
                ),
              }
            : r,
        ),
      );
      toast.success(`"${newSub.name}" sub-community added`);
    }
    setDialog(null);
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
      const result = mergeCommunityRows(religions, rows);
      setReligions(result.religions);
      toast.success(
        `Imported ${rows.length - result.skippedRows} row(s): ${result.addedReligions} religion(s), ${result.addedCommunities} community(ies), ${result.addedSubCommunities} sub-community(ies) added.`,
      );
      setBulkDialogOpen(false);
      setBulkFile(null);
    } catch {
      toast.error("Could not read that file. Please upload a valid .xlsx, .xls, or .csv file.");
    } finally {
      setIsImporting(false);
    }
  };

  const deleteCommunity = (religionId: string, communityId: string) => {
    setReligions((prev) =>
      prev.map((r) => (r.id === religionId ? { ...r, communities: r.communities.filter((c) => c.id !== communityId) } : r)),
    );
    toast.success("Community deleted");
  };

  const deleteSub = (religionId: string, communityId: string, subId: string) => {
    setReligions((prev) =>
      prev.map((r) =>
        r.id === religionId
          ? {
              ...r,
              communities: r.communities.map((c) =>
                c.id === communityId ? { ...c, subCommunities: c.subCommunities.filter((s) => s.id !== subId) } : c,
              ),
            }
          : r,
      ),
    );
    toast.success("Sub-community removed");
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Community" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Community</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Religion, community/caste, and sub-community master data — all in one place.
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
            {religions.map((r) => (
              <button
                key={r.id}
                onClick={() => setActiveReligionId(r.id)}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                  r.id === activeReligionId
                    ? "bg-admin-primary text-white"
                    : "text-zinc-600 hover:bg-admin-surface-2 dark:text-zinc-300",
                )}
              >
                <span className="truncate">{r.name}</span>
                <span
                  className={cn(
                    "ml-2 shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                    r.id === activeReligionId ? "bg-white/20" : "bg-admin-surface-2 text-zinc-400",
                  )}
                >
                  {r.communities.length}
                </span>
              </button>
            ))}
          </div>
        </Card>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search community…" className="pl-9" />
            </div>
            <Button size="sm" variant="outline" onClick={() => openDialog({ kind: "community", religionId: activeReligion.id })}>
              <Plus className="h-4 w-4" /> Add Community under {activeReligion.name}
            </Button>
          </div>

          <div className="flex flex-col gap-2.5">
            {filteredCommunities.map((community) => {
              const isOpen = expanded.has(community.id);
              return (
                <Card key={community.id} className="overflow-hidden">
                  <button
                    onClick={() => toggleExpanded(community.id)}
                    className="flex w-full items-center gap-3 p-4 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-admin-primary-light text-admin-primary">
                      <Landmark className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-zinc-800 dark:text-zinc-100">{community.name}</span>
                      <span className="block text-xs text-zinc-400">{community.subCommunities.length} sub-communities</span>
                    </span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCommunity(activeReligion.id, community.id);
                      }}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-zinc-400 transition-transform", isOpen && "rotate-180")} />
                  </button>

                  {isOpen && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-admin-border px-4 py-3">
                      {community.subCommunities.map((sub) => (
                        <span
                          key={sub.id}
                          className="flex items-center gap-1.5 rounded-full border border-admin-border bg-admin-surface-2 px-3 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300"
                        >
                          {sub.name}
                          <button
                            onClick={() => deleteSub(activeReligion.id, community.id, sub.id)}
                            className="text-zinc-400 hover:text-rose-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <button
                        onClick={() => openDialog({ kind: "sub", religionId: activeReligion.id, communityId: community.id })}
                        className="flex items-center gap-1 rounded-full border border-dashed border-admin-primary/50 px-3 py-1 text-xs font-medium text-admin-primary hover:bg-admin-primary-light"
                      >
                        <Plus className="h-3 w-3" /> Add Sub-community
                      </button>
                    </div>
                  )}
                </Card>
              );
            })}
            {filteredCommunities.length === 0 && (
              <p className="py-12 text-center text-sm text-zinc-400">No communities found under {activeReligion.name}.</p>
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
                {dialog.kind === "community" && `Add a new community/caste under ${activeReligion.name}.`}
                {dialog.kind === "sub" && "Add a new sub-community entry."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitDialog} className="flex flex-col gap-4">
              <FormField label="Name" required>
                <Input value={inputValue} onChange={(e) => setInputValue(e.target.value)} autoFocus required />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
                <Button type="submit">Add</Button>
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
        religions → communities (religion_id) → sub_communities (community_id)
      </div>
    </div>
  );
}
