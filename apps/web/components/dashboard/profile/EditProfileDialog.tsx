"use client";

import * as React from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { extractApiErrorMessage } from "@/lib/api/client";
import { updateMyProfile, type ApiProfile } from "@/lib/api/profiles";
import { cn } from "@/lib/utils";
import { PROFILE_SECTIONS, sectionDef, type ProfileSectionKey } from "./profile-fields";

function initialValues(profile: ApiProfile, section: ProfileSectionKey): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of sectionDef(section).fields) {
    const raw = profile[field.key] as string | number | null | undefined;
    values[field.key as string] = raw !== null && raw !== undefined ? String(raw) : "";
  }
  return values;
}

/**
 * Edits one section of the member's own profile (PATCH /profiles/me). The
 * pills at the top switch section, so "Edit Profile" can walk through all of
 * them while a card's "Edit" link opens straight on its own section.
 */
export function EditProfileDialog({
  open,
  section,
  profile,
  onSectionChange,
  onClose,
  onSaved,
}: {
  open: boolean;
  section: ProfileSectionKey;
  profile: ApiProfile;
  onSectionChange: (section: ProfileSectionKey) => void;
  onClose: () => void;
  onSaved: (profile: ApiProfile) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-3xl border-member-line bg-white" onClose={onClose}>
        {/* Keyed by section: switching section starts from that section's saved values. */}
        <SectionForm key={section} section={section} profile={profile} onSectionChange={onSectionChange} onClose={onClose} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}

function SectionForm({
  section,
  profile,
  onSectionChange,
  onClose,
  onSaved,
}: {
  section: ProfileSectionKey;
  profile: ApiProfile;
  onSectionChange: (section: ProfileSectionKey) => void;
  onClose: () => void;
  onSaved: (profile: ApiProfile) => void;
}) {
  const def = sectionDef(section);
  const [values, setValues] = React.useState<Record<string, string>>(() => initialValues(profile, section));
  const [saving, setSaving] = React.useState(false);

  const setValue = (key: string, value: string) => setValues((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const field of def.fields) {
        const raw = values[field.key as string] ?? "";
        payload[field.key as string] = raw.trim() === "" ? null : field.type === "number" ? Number(raw) : raw;
      }
      const updated = await updateMyProfile(payload);
      onSaved(updated);
      toast.success(`${def.title} updated`);
      onClose();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, `Could not update ${def.title.toLowerCase()}`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-heading text-[22px] font-semibold text-wed-mulberry">Edit Profile</DialogTitle>
        <DialogDescription className="text-member-muted">Changes are saved to your profile straight away.</DialogDescription>
      </DialogHeader>

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Profile sections">
        {PROFILE_SECTIONS.map((item) => {
          const active = item.key === section;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={saving}
              onClick={() => onSectionChange(item.key)}
              className={cn(
                "h-9 rounded-full border px-4 text-[13px] transition-colors",
                active
                  ? "border-transparent bg-wed-blush font-semibold text-wed-mulberry"
                  : "border-member-line bg-white text-member-ink hover:bg-wed-blush/60",
              )}
            >
              {item.title}
            </button>
          );
        })}
      </div>

      <div className={def.wide ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
        {def.fields.map((field) => {
          const key = field.key as string;
          const value = values[key] ?? "";
          return (
            <label key={key} className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-member-ink">{field.label}</span>
              {field.type === "select" ? (
                <Select value={value} onChange={(e) => setValue(key, e.target.value)}>
                  <option value="">Not provided</option>
                  {/* Keep a saved value that is not in the standard list selectable. */}
                  {value && !field.options?.includes(value) && <option value={value}>{value}</option>}
                  {field.options?.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </Select>
              ) : field.type === "textarea" ? (
                <Textarea rows={def.wide ? 6 : 3} value={value} onChange={(e) => setValue(key, e.target.value)} />
              ) : (
                <Input
                  type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"}
                  min={field.type === "number" ? 0 : undefined}
                  value={value}
                  onChange={(e) => setValue(key, e.target.value)}
                />
              )}
            </label>
          );
        })}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Save
        </Button>
      </DialogFooter>
    </>
  );
}
