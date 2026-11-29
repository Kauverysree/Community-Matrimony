"use client";

import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";

import { getProfile, toUiProfile } from "@/lib/api/profiles";
import type { Profile } from "@/lib/admin/dummy-data";
import { ProfileDetailView } from "@/components/admin/profiles/ProfileDetailView";

export default function BrideProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadedNotFound, setLoadedNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getProfile(id)
      .then((p) => {
        if (!cancelled) setProfile(toUiProfile(p));
      })
      .catch(() => {
        if (!cancelled) setLoadedNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loadedNotFound) notFound();
  if (!profile) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <span className="text-sm text-zinc-500">Loading…</span>
      </div>
    );
  }
  return <ProfileDetailView profile={profile} />;
}
