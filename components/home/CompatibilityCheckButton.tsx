"use client";

import * as React from "react";

import { CompatibilityModal } from "@/components/admin/compatibility/CompatibilityModal";

export function CompatibilityCheckButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && <CompatibilityModal onClose={() => setOpen(false)} />}
    </>
  );
}
