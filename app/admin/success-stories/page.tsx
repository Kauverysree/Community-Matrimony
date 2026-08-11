"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Heart, Pencil, Trash2 } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";

interface Story {
  id: string;
  brideName: string;
  groomName: string;
  weddingDate: string;
  story: string;
  status: "published" | "draft";
  brideImg: string;
  groomImg: string;
}

const STORIES: Story[] = [
  { id: "1", brideName: "Ananya", groomName: "Karthik", weddingDate: "2026-02-14", story: "We found each other through Community Matrimony and instantly connected over shared values. Grateful for this platform!", status: "published", brideImg: "https://i.pravatar.cc/150?img=5", groomImg: "https://i.pravatar.cc/150?img=12" },
  { id: "2", brideName: "Divya", groomName: "Vijay", weddingDate: "2025-12-01", story: "Our families connected quickly and we knew it was meant to be. Thank you for helping us find true love.", status: "published", brideImg: "https://i.pravatar.cc/150?img=25", groomImg: "https://i.pravatar.cc/150?img=33" },
  { id: "3", brideName: "Sneha", groomName: "Prakash", weddingDate: "2026-06-20", story: "A wonderful journey from strangers to soulmates, all thanks to the detailed profile matching.", status: "draft", brideImg: "https://i.pravatar.cc/150?img=44", groomImg: "https://i.pravatar.cc/150?img=51" },
];

export default function SuccessStoriesPage() {
  const [stories, setStories] = React.useState(STORIES);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Success Stories" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Success Stories</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Celebrate couples who found each other on the platform.</p>
        </div>
        <Button onClick={() => toast.success("New story draft created")}>
          <Plus className="h-4 w-4" /> Add Story
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {stories.map((s) => (
          <Card key={s.id} className="flex flex-col gap-3 p-5">
            <div className="flex items-center justify-center gap-[-8px]">
              <Avatar src={s.brideImg} alt={s.brideName} size={56} className="border-2 border-admin-surface" />
              <span className="-mx-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-rose-500 ring-2 ring-admin-surface">
                <Heart className="h-3.5 w-3.5 fill-white text-white" />
              </span>
              <Avatar src={s.groomImg} alt={s.groomName} size={56} className="border-2 border-admin-surface" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-zinc-800 dark:text-zinc-100">{s.brideName} & {s.groomName}</p>
              <p className="text-xs text-zinc-400">Married on {s.weddingDate}</p>
            </div>
            <p className="line-clamp-3 text-sm text-zinc-500 dark:text-zinc-400">&ldquo;{s.story}&rdquo;</p>
            <div className="mt-auto flex items-center justify-between border-t border-admin-border pt-3">
              <Badge variant={s.status === "published" ? "success" : "secondary"}>{s.status}</Badge>
              <div className="flex gap-1">
                <button onClick={() => toast("Edit story")} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary">
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => { setStories((prev) => prev.filter((x) => x.id !== s.id)); toast.success("Story deleted"); }}
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
