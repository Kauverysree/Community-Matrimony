"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2, Palette, RotateCcw, Save, Upload } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { HoroscopeCard } from "@/components/horoscope/HoroscopeCard";
import type { HoroscopeCardData, HoroscopeTemplateConfig } from "@/components/horoscope/HoroscopeTemplateConfig";
import { extractApiErrorMessage } from "@/lib/api/client";
import { getHoroscopeTemplate, resetHoroscopeTemplate, updateHoroscopeTemplate, uploadHoroscopeTemplateLogo } from "@/lib/api/horoscope";
import { useAuthStore } from "@/lib/stores/auth-store";

// Not a real profile - the admin editor previews design changes without
// exposing (or requiring) any actual bride/groom's data.
const SAMPLE_DATA: HoroscopeCardData = {
  name: "Priya Lakshmi",
  gender: "bride",
  dateOfBirth: "1998-06-14",
  birthTime: "06:45 AM",
  birthPlace: "Chennai, Tamil Nadu",
  rasi: "Simha",
  nakshatra: "Pooram",
  lagnam: "Simha",
  gothram: "Bharadwaja",
  profileCode: "CMBDEMO001",
  horoscopePdfUrl: null,
  photoUrl: null,
};

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected file"));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

export default function HoroscopeTemplatePage() {
  // Reset to Default is a Super Admin-only action (Admin can edit/save but
  // not reset) - mirrored server-side by require_role("super_admin") on
  // POST /admin/horoscope/template/reset, this is just the matching UX gate.
  const isSuperAdmin = useAuthStore((state) => state.user?.roles.includes("super_admin") ?? false);
  const [draft, setDraft] = React.useState<HoroscopeTemplateConfig | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const template = await getHoroscopeTemplate();
        if (!cancelled) setDraft(template.config);
      } catch (error) {
        if (!cancelled) toast.error(extractApiErrorMessage(error, "Could not load the horoscope template"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function updateField<K extends keyof HoroscopeTemplateConfig>(key: K, value: HoroscopeTemplateConfig[K]) {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function updateColor<K extends keyof HoroscopeTemplateConfig["colors"]>(key: K, value: string) {
    setDraft((prev) => (prev ? { ...prev, colors: { ...prev.colors, [key]: value } } : prev));
  }

  function updateVisibility<K extends keyof HoroscopeTemplateConfig["sectionVisibility"]>(key: K, value: boolean) {
    setDraft((prev) => (prev ? { ...prev, sectionVisibility: { ...prev.sectionVisibility, [key]: value } } : prev));
  }

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      toast.error("Logo must be under 2MB");
      return;
    }
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.error("Logo must be a PNG or JPEG image");
      return;
    }
    setUploadingLogo(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const logoUrl = await uploadHoroscopeTemplateLogo(dataUrl);
      updateField("logoUrl", logoUrl);
      toast.success("Logo uploaded - click Save to apply it");
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not upload the logo"));
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    try {
      const template = await updateHoroscopeTemplate(draft);
      setDraft(template.config);
      toast.success("Horoscope template saved");
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not save the horoscope template"));
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setResetting(true);
    try {
      const template = await resetHoroscopeTemplate();
      setDraft(template.config);
      toast.success("Horoscope template reset to default");
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not reset the horoscope template"));
    } finally {
      setResetting(false);
    }
  }

  if (loading || !draft) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-zinc-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading horoscope template…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b border-admin-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-admin-primary-light text-admin-primary">
            <Palette className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">Horoscope Template</h1>
            <p className="mt-0.5 max-w-2xl text-sm text-zinc-500">
              Configure the design bride/groom members see under Preview Horoscope. Changes apply immediately below;
              click Save to publish them.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {isSuperAdmin && (
            <Button variant="outline" onClick={handleReset} disabled={resetting || saving}>
              {resetting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              Reset to Default
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || resetting}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Text</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <FormField label="Title">
                <Input value={draft.title} onChange={(e) => updateField("title", e.target.value)} />
              </FormField>
              <FormField label="Subtitle">
                <Input value={draft.subtitle} onChange={(e) => updateField("subtitle", e.target.value)} />
              </FormField>
              <FormField label="Contact Line">
                <Input value={draft.contactLine ?? ""} onChange={(e) => updateField("contactLine", e.target.value || null)} />
              </FormField>
              <FormField label="Footer Text">
                <Input value={draft.footerText ?? ""} onChange={(e) => updateField("footerText", e.target.value || null)} />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Logo</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              {draft.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draft.logoUrl} alt="Current logo" className="h-12 w-12 rounded-full border object-cover" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed text-xs text-zinc-400">
                  None
                </span>
              )}
              <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border px-4 text-sm font-medium hover:bg-admin-surface-2">
                {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Upload Logo
                <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleLogoChange} disabled={uploadingLogo} />
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Colors</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <FormField label="Primary">
                <Input type="color" value={draft.colors.primary} onChange={(e) => updateColor("primary", e.target.value)} className="h-10 px-2" />
              </FormField>
              <FormField label="Accent">
                <Input type="color" value={draft.colors.accent} onChange={(e) => updateColor("accent", e.target.value)} className="h-10 px-2" />
              </FormField>
              <FormField label="Border">
                <Input type="color" value={draft.colors.border} onChange={(e) => updateColor("border", e.target.value)} className="h-10 px-2" />
              </FormField>
              <FormField label="Panel Background">
                <Input type="color" value={draft.colors.panelBg} onChange={(e) => updateColor("panelBg", e.target.value)} className="h-10 px-2" />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Section Visibility</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col divide-y">
              {(
                [
                  ["showBirthTime", "Time of Birth"],
                  ["showBirthPlace", "Place of Birth"],
                  ["showLagnam", "Lagnam"],
                  ["showGothram", "Gothram"],
                  ["showHoroscopePdfLink", "Uploaded Horoscope Link"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between py-2.5">
                  <p className="text-sm text-zinc-700 dark:text-zinc-300">{label}</p>
                  <Switch checked={draft.sectionVisibility[key]} onChange={(e) => updateVisibility(key, e.target.checked)} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-3 text-sm font-medium text-zinc-500">Live Preview (sample data)</p>
          <HoroscopeCard config={draft} data={SAMPLE_DATA} />
        </div>
      </div>
    </div>
  );
}
