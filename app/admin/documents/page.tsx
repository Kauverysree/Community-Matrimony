"use client";

import * as React from "react";
import { toast } from "sonner";
import { Search, Eye, Download, CheckCircle2, XCircle, FileText } from "lucide-react";

import type { DocumentQueueItem } from "@/lib/admin/documents-data";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

// No Document table/API exists yet in the backend (see services/auth-service -
// only User, Role, Permission, Profile, and audit tables are real). This page
// keeps its UI shell but starts empty rather than showing fabricated rows.
const DOCUMENTS_QUEUE: DocumentQueueItem[] = [];

export default function DocumentsPage() {
  const [tab, setTab] = React.useState<"pending" | "approved" | "rejected">("pending");
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [preview, setPreview] = React.useState<DocumentQueueItem | null>(null);

  const filtered = DOCUMENTS_QUEUE.filter(
    (d) => d.status === tab && `${d.profileName} ${d.profileId} ${d.documentName}`.toLowerCase().includes(search.toLowerCase()),
  );

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((d) => d.id)));
  };

  const counts = {
    pending: DOCUMENTS_QUEUE.filter((d) => d.status === "pending").length,
    approved: DOCUMENTS_QUEUE.filter((d) => d.status === "approved").length,
    rejected: DOCUMENTS_QUEUE.filter((d) => d.status === "rejected").length,
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Documents" }]} />
      <div>
        <h1 className="heading-section">Document Verification</h1>
        <p className="text-muted">Review and moderate uploaded identity & educational documents.</p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="pending">Pending ({counts.pending})</TabsTrigger>
            <TabsTrigger value="approved">Approved ({counts.approved})</TabsTrigger>
            <TabsTrigger value="rejected">Rejected ({counts.rejected})</TabsTrigger>
          </TabsList>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search documents…" className="pl-9" />
          </div>
        </div>

        {selected.size > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-lg bg-admin-primary-light px-4 py-2 text-sm font-medium text-admin-primary">
            <span>{selected.size} document(s) selected</span>
            <div className="flex gap-3">
              <button className="hover:underline" onClick={() => { toast.success(`Bulk approved ${selected.size} documents`); setSelected(new Set()); }}>
                Bulk Approve
              </button>
              <button className="hover:underline" onClick={() => { toast.success(`Bulk rejected ${selected.size} documents`); setSelected(new Set()); }}>
                Bulk Reject
              </button>
            </div>
          </div>
        )}

        {(["pending", "approved", "rejected"] as const).map((t) => (
          <TabsContent key={t} value={t}>
            <Card className="overflow-hidden">
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="w-10 px-4 py-3">
                        <Checkbox checked={filtered.length > 0 && selected.size === filtered.length} onChange={toggleAll} />
                      </th>
                      <th className="px-3 py-3">Profile</th>
                      <th className="px-3 py-3">Document</th>
                      <th className="px-3 py-3">Uploaded On</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((doc) => (
                      <tr key={doc.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                        <td className="px-4 py-3">
                          <Checkbox
                            checked={selected.has(doc.id)}
                            onChange={() => {
                              const next = new Set(selected);
                              if (next.has(doc.id)) next.delete(doc.id);
                              else next.add(doc.id);
                              setSelected(next);
                            }}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={doc.profilePhoto} alt={doc.profileName} size={32} />
                            <span>
                              <span className="block font-medium text-zinc-800 dark:text-zinc-100">{doc.profileName}</span>
                              <span className="block text-xs text-zinc-400">{doc.profileId}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{doc.documentName}</td>
                        <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{doc.uploadedOn}</td>
                        <td className="px-3 py-3">
                          <Badge variant={doc.status === "approved" ? "success" : doc.status === "rejected" ? "danger" : "warning"}>
                            {doc.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button onClick={() => setPreview(doc)} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary" title="Preview">
                              <Eye className="h-4 w-4" />
                            </button>
                            <button className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary" title="Download">
                              <Download className="h-4 w-4" />
                            </button>
                            <button onClick={() => toast.success(`Approved ${doc.documentName} for ${doc.profileName}`)} className="rounded-md p-1.5 text-zinc-400 hover:bg-pink-50 hover:text-pink-600" title="Approve">
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button onClick={() => toast.error(`Rejected ${doc.documentName} for ${doc.profileName}`)} className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600" title="Reject">
                              <XCircle className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-16 text-center text-sm text-zinc-400">No documents in this queue.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        {preview && (
          <DialogContent onClose={() => setPreview(null)}>
            <DialogHeader>
              <DialogTitle>{preview.documentName}</DialogTitle>
              <DialogDescription>{preview.profileName} · {preview.profileId}</DialogDescription>
            </DialogHeader>
            <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-admin-border bg-admin-surface-2/40">
              <FileText className="h-12 w-12 text-admin-primary" />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPreview(null)}>Close</Button>
              <Button onClick={() => { toast.success("Approved"); setPreview(null); }}>Approve</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
