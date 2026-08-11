"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Search } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";

export interface MasterDataRow {
  id: string;
  name: string;
  members: number;
  enabled: boolean;
}

export function MasterDataManager({
  title,
  description,
  itemLabel,
  seed,
}: {
  title: string;
  description: string;
  itemLabel: string;
  seed: MasterDataRow[];
}) {
  const [rows, setRows] = React.useState(seed);
  const [search, setSearch] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<MasterDataRow | null>(null);
  const [name, setName] = React.useState("");

  const filtered = rows.filter((r) => r.name.toLowerCase().includes(search.toLowerCase()));

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDialogOpen(true);
  };
  const openEdit = (row: MasterDataRow) => {
    setEditing(row);
    setName(row.name);
    setDialogOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      setRows((prev) => prev.map((r) => (r.id === editing.id ? { ...r, name } : r)));
      toast.success(`${itemLabel} updated`);
    } else {
      setRows((prev) => [{ id: crypto.randomUUID(), name, members: 0, enabled: true }, ...prev]);
      toast.success(`${itemLabel} created`);
    }
    setDialogOpen(false);
  };

  const remove = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
    toast.success(`${itemLabel} deleted`);
  };

  const toggle = (id: string) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: title }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{title}</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add {itemLabel}
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${itemLabel.toLowerCase()}…`} className="pl-9" />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3">{itemLabel} Name</th>
                <th className="px-3 py-3">Members</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                  <td className="px-4 py-3 font-medium text-zinc-800 dark:text-zinc-100">{row.name}</td>
                  <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{row.members.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <Switch checked={row.enabled} onChange={() => toggle(row.id)} />
                      <Badge variant={row.enabled ? "success" : "secondary"}>{row.enabled ? "Enabled" : "Disabled"}</Badge>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={() => openEdit(row)} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => remove(row.id)} className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-12 text-center text-sm text-zinc-400">No {itemLabel.toLowerCase()} found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${itemLabel}` : `Add ${itemLabel}`}</DialogTitle>
            <DialogDescription>{editing ? `Update this ${itemLabel.toLowerCase()}.` : `Create a new ${itemLabel.toLowerCase()} entry.`}</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="flex flex-col gap-4">
            <FormField label={`${itemLabel} Name`} required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit">{editing ? "Save Changes" : "Create"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
