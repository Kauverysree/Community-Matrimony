"use client";

import { useState } from "react";

import { useThemeStore } from "@/lib/stores/theme-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

export default function AdminThemePage() {
  const brand = useThemeStore((state) => state.brand);
  const accent = useThemeStore((state) => state.accent);
  const setColors = useThemeStore((state) => state.setColors);
  const reset = useThemeStore((state) => state.reset);

  const [brandDraft, setBrandDraft] = useState(brand);
  const [accentDraft, setAccentDraft] = useState(accent);
  const [saved, setSaved] = useState(false);

  function handleSave() {
    setColors(brandDraft, accentDraft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function handleReset() {
    reset();
    setBrandDraft(useThemeStore.getState().brand);
    setAccentDraft(useThemeStore.getState().accent);
  }

  return (
    <div className="max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle>Site Theme</CardTitle>
          <CardDescription>
            Changes apply immediately across the site and are remembered on this device.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {saved && (
            <div role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
              Theme saved.
            </div>
          )}

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="brand-color">Brand color</Label>
              <p className="text-xs text-zinc-500">Headers, banners, links</p>
            </div>
            <input
              id="brand-color"
              type="color"
              value={brandDraft}
              onChange={(event) => setBrandDraft(event.target.value)}
              className="h-10 w-16 cursor-pointer rounded border border-zinc-200"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="accent-color">Accent color</Label>
              <p className="text-xs text-zinc-500">Buttons and calls to action</p>
            </div>
            <input
              id="accent-color"
              type="color"
              value={accentDraft}
              onChange={(event) => setAccentDraft(event.target.value)}
              className="h-10 w-16 cursor-pointer rounded border border-zinc-200"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" onClick={handleSave}>
              Save theme
            </Button>
            <Button type="button" variant="outline" onClick={handleReset}>
              Reset to default
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
