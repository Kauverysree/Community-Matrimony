"use client";

import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";

import { getProfile, type ApiProfile } from "@/lib/api/profiles";
import { ProfileEditView } from "@/components/admin/profiles/ProfileEditView";

export default function EditGroomProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<ApiProfile | null>(null);
  const [loadedNotFound, setLoadedNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getProfile(id)
      .then((p) => {
        if (!cancelled) setProfile(p);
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
  return <ProfileEditView profile={profile} />;
}
