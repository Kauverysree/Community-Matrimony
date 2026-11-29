"use client";

import * as React from "react";
import { Heart } from "lucide-react";

import type { Profile } from "@/lib/admin/dummy-data";
import { CompatibilityModal } from "@/components/admin/compatibility/CompatibilityModal";

export function CompatibilityLauncher({ profile }: { profile: Profile }) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-md bg-gradient-to-r from-admin-primary to-admin-gold px-4 text-sm font-medium text-white shadow-sm transition-transform hover:scale-[1.02]"
      >
        <Heart className="h-4 w-4 fill-white" /> Check Compatibility
      </button>

      {open && (
        <CompatibilityModal
          defaultBrideName={profile.gender === "bride" ? profile.name : ""}
          defaultGroomName={profile.gender === "groom" ? profile.name : ""}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
