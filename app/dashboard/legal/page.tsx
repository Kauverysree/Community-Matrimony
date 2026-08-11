"use client";

import { Cookie, FileText, RefreshCcw, Scale, ShieldQuestion } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { Card, CardContent } from "@/components/ui/card";
import { ComingSoon } from "@/components/dashboard/ComingSoon";
import { LEGAL_DOCS } from "@/lib/demo/matrimony-mock";

const ICONS: Record<string, typeof FileText> = {
  terms: FileText,
  privacy: ShieldQuestion,
  refund: RefreshCcw,
  cookies: Cookie,
};

export default function LegalPage() {
  return (
    <>
      <ModuleHeader icon={Scale} title="Legal" description="Terms, policies, and everything that governs your use of the platform." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {LEGAL_DOCS.map((doc) => {
          const Icon = ICONS[doc.id] ?? FileText;
          return (
            <Card key={doc.id} className="flex items-center justify-between border-wed-rose/30 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-wed-blush text-wed-flamingo">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-medium text-wed-mulberry">{doc.title}</p>
                  <p className="text-xs text-zinc-500">Last updated {doc.updated}</p>
                </div>
              </div>
              <ComingSoon triggerClassName="inline-flex items-center rounded-full border border-wed-rose/50 px-3 py-1.5 text-xs font-medium text-wed-mulberry hover:bg-wed-blush">
                Read
              </ComingSoon>
            </Card>
          );
        })}
      </div>

      <Card className="border-wed-rose/30">
        <CardContent className="p-6 text-sm text-zinc-500">
          By using Community Matrimony, you agree to our full terms and policies. Documents are reviewed periodically to reflect current regulations and platform practices.
        </CardContent>
      </Card>
    </>
  );
}
