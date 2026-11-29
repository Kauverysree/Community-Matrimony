"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";

import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";
import { HoroscopeCard } from "@/components/horoscope/HoroscopeCard";
import type { HoroscopeCardData, HoroscopeTemplateConfig } from "@/components/horoscope/HoroscopeTemplateConfig";
import { extractApiErrorMessage } from "@/lib/api/client";
import { getMyProfile, type ApiProfile } from "@/lib/api/profiles";
import { getHoroscopeTemplate } from "@/lib/api/horoscope";

function toCardData(profile: ApiProfile): HoroscopeCardData {
  return {
    name: profile.name,
    gender: profile.profile_type,
    dateOfBirth: profile.date_of_birth,
    birthTime: profile.birth_time,
    birthPlace: profile.birth_place,
    rasi: profile.rasi,
    nakshatra: profile.nakshatra,
    lagnam: profile.lagnam,
    gothram: profile.gothram,
    profileCode: profile.profile_code,
    horoscopePdfUrl: profile.horoscope_pdf_url,
    // profile_picture_url is never actually populated yet (see
    // lib/api/profiles.ts::toUiProfile) - the selfie is the only real
    // captured photo on file, so it's the fallback, matching that pattern.
    photoUrl: profile.profile_picture_url ?? profile.selfie_url ?? null,
  };
}

export default function HoroscopePreviewPage() {
  const [config, setConfig] = React.useState<HoroscopeTemplateConfig | null>(null);
  const [data, setData] = React.useState<HoroscopeCardData | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Both calls are identity-scoped by their own service (GET
        // /profiles/me resolves the profile from the JWT, never from a
        // client-supplied id) - this page can never show another user's
        // horoscope.
        const [profile, template] = await Promise.all([getMyProfile(), getHoroscopeTemplate()]);
        if (cancelled) return;
        setData(toCardData(profile));
        setConfig(template.config);
      } catch (error) {
        if (!cancelled) toast.error(extractApiErrorMessage(error, "Could not load your horoscope preview"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <ModuleHeader icon={Sparkles} title="Preview Horoscope" description="Your horoscope, as it appears to members who request access.">
        <Link
          href="/dashboard/photos-horoscope"
          className="no-print inline-flex h-10 items-center gap-1.5 rounded-full border border-wed-rose/50 px-4 text-sm font-medium text-wed-mulberry hover:bg-wed-blush"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </ModuleHeader>

      {loading && (
        <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your horoscope…
        </div>
      )}

      {!loading && config && data && (
        <div className="mx-auto w-full max-w-4xl print:max-w-none">
          <HoroscopeCard config={config} data={data} onPrint={() => window.print()} />
        </div>
      )}

      {!loading && (!config || !data) && (
        <p className="py-16 text-center text-sm text-zinc-500">
          Your horoscope preview isn&apos;t available right now. Please try again shortly.
        </p>
      )}
    </>
  );
}
