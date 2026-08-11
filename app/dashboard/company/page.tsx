"use client";

import { Award, Briefcase, Building2, Newspaper, NotebookPen, Radio, Trophy } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { COMPANY_LINKS } from "@/lib/demo/matrimony-mock";

const ICONS: Record<string, typeof Building2> = {
  about: Building2,
  awards: Award,
  careers: Briefcase,
  media: Radio,
  "success-stories": Trophy,
  blog: NotebookPen,
  news: Newspaper,
};

export default function CompanyPage() {
  return (
    <>
      <ModuleHeader icon={Building2} title="Company" description="Learn more about who we are, what we've built, and how to join us." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {COMPANY_LINKS.map((c) => (
          <SectionCard key={c.id} icon={ICONS[c.id] ?? Building2} title={c.title}>
            <p className="text-sm text-zinc-500">{c.description}</p>
          </SectionCard>
        ))}
      </div>
    </>
  );
}
