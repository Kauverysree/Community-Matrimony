"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";

const FIELDS: Array<{ label: string; type: "select" | "text" }> = [
  { label: "Religion", type: "select" },
  { label: "Community", type: "select" },
  { label: "Sub Caste", type: "select" },
  { label: "Mother Tongue", type: "select" },
  { label: "Age (min - max)", type: "text" },
  { label: "Height (min - max)", type: "text" },
  { label: "Education", type: "select" },
  { label: "Occupation", type: "select" },
  { label: "Salary", type: "select" },
  { label: "Country", type: "select" },
  { label: "State", type: "select" },
  { label: "City", type: "select" },
  { label: "Star", type: "select" },
  { label: "Rasi", type: "select" },
  { label: "Dhosam", type: "select" },
  { label: "Marital Status", type: "select" },
  { label: "Children", type: "select" },
  { label: "Food", type: "select" },
  { label: "Lifestyle", type: "select" },
];

export function SearchFiltersPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [submitted, setSubmitted] = useState(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange} side="right" className="w-full max-w-md border-wed-rose/30 bg-white text-wed-brown sm:w-[420px]">
      <div className="flex h-full flex-col overflow-y-auto p-6">
        <h2 className="text-xl text-wed-mulberry">Search Partner</h2>
        <p className="mt-1 text-xs text-zinc-500">Narrow down matches using detailed preferences</p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {FIELDS.map((field) => (
            <div key={field.label} className={field.label.includes("min") ? "col-span-2" : ""}>
              <Label className="mb-1 block text-xs">{field.label}</Label>
              {field.type === "select" ? (
                <Select defaultValue="">
                  <option value="" disabled>
                    Any
                  </option>
                </Select>
              ) : (
                <Input placeholder="Any" />
              )}
            </div>
          ))}
        </div>

        <Button className="mt-6" onClick={() => setSubmitted(true)}>
          Search
        </Button>
        {submitted && (
          <p className="mt-3 rounded-lg bg-wed-blush p-3 text-center text-xs text-wed-mulberry">
            Search results aren&apos;t wired up yet — this panel is a preview of the filters coming soon.
          </p>
        )}
      </div>
    </Sheet>
  );
}
