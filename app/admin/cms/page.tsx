"use client";

import * as React from "react";
import { toast } from "sonner";
import { Pencil, Newspaper } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { Input } from "@/components/ui/input";

interface CmsPageEntry {
  id: string;
  title: string;
  slug: string;
  status: "published" | "draft";
  updatedOn: string;
}

const PAGES: CmsPageEntry[] = [
  { id: "1", title: "Home Page Content", slug: "/", status: "published", updatedOn: "2026-07-18" },
  { id: "2", title: "About Us", slug: "/about", status: "published", updatedOn: "2026-06-02" },
  { id: "3", title: "Privacy Policy", slug: "/privacy-policy", status: "published", updatedOn: "2026-05-10" },
  { id: "4", title: "Terms & Conditions", slug: "/terms", status: "published", updatedOn: "2026-05-10" },
  { id: "5", title: "Contact Us", slug: "/contact", status: "draft", updatedOn: "2026-07-25" },
];

export default function CmsPage() {
  const [editing, setEditing] = React.useState<CmsPageEntry | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "CMS" }]} />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Content Management</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Manage static pages shown across the public site.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {PAGES.map((page) => (
          <Card key={page.id} className="flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-admin-primary-light text-admin-primary">
                <Newspaper className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-zinc-800 dark:text-zinc-100">{page.title}</p>
                <p className="truncate text-xs text-zinc-400">{page.slug}</p>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-admin-border pt-3">
              <div>
                <Badge variant={page.status === "published" ? "success" : "secondary"}>{page.status}</Badge>
                <p className="mt-1 text-[11px] text-zinc-400">Updated {page.updatedOn}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setEditing(page)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        {editing && (
          <DialogContent onClose={() => setEditing(null)} className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit {editing.title}</DialogTitle>
              <DialogDescription>{editing.slug}</DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => { e.preventDefault(); toast.success("Page content saved"); setEditing(null); }}
              className="flex flex-col gap-4"
            >
              <FormField label="Page Title"><Input defaultValue={editing.title} /></FormField>
              <FormField label="Content">
                <Textarea className="min-h-40" defaultValue="Edit the page body content here. Supports rich text in production." />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                <Button type="submit">Save Page</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
