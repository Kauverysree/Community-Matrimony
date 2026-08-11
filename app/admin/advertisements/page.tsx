"use client";

import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Megaphone } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

interface Ad {
  id: string;
  title: string;
  position: string;
  startDate: string;
  endDate: string;
  clicks: number;
  active: boolean;
}

const ADS: Ad[] = [
  { id: "1", title: "Gold Plan Diwali Offer", position: "Homepage Banner", startDate: "2026-07-01", endDate: "2026-08-15", clicks: 12480, active: true },
  { id: "2", title: "Verified Profiles Campaign", position: "Sidebar", startDate: "2026-06-10", endDate: "2026-07-31", clicks: 4210, active: true },
  { id: "3", title: "Wedding Photography Partner", position: "Dashboard Footer", startDate: "2026-05-01", endDate: "2026-06-30", clicks: 980, active: false },
];

export default function AdvertisementsPage() {
  const [ads, setAds] = React.useState(ADS);

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Advertisement Management" }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Advertisement Management</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Manage promotional banners across the platform.</p>
        </div>
        <Button onClick={() => toast.success("New advertisement draft created")}>
          <Plus className="h-4 w-4" /> Add Advertisement
        </Button>
      </div>

      <div className="flex flex-col gap-4">
        {ads.map((ad) => (
          <Card key={ad.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex h-20 w-full items-center justify-center rounded-xl bg-gradient-to-br from-admin-primary to-admin-gold text-white sm:w-36">
              <Megaphone className="h-8 w-8" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-zinc-800 dark:text-zinc-100">{ad.title}</p>
              <p className="text-xs text-zinc-400">{ad.position} · {ad.startDate} to {ad.endDate}</p>
              <p className="mt-1 text-xs text-admin-primary">{ad.clicks.toLocaleString("en-IN")} clicks</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={ad.active} onChange={() => setAds((prev) => prev.map((a) => (a.id === ad.id ? { ...a, active: !a.active } : a)))} />
                <Badge variant={ad.active ? "success" : "secondary"}>{ad.active ? "Active" : "Paused"}</Badge>
              </div>
              <button onClick={() => toast("Edit advertisement")} className="rounded-md p-1.5 text-zinc-400 hover:bg-admin-surface-2 hover:text-admin-primary">
                <Pencil className="h-4 w-4" />
              </button>
              <button
                onClick={() => { setAds((prev) => prev.filter((a) => a.id !== ad.id)); toast.success("Advertisement deleted"); }}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
