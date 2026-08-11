import { notFound } from "next/navigation";

import { BRIDE_PROFILES } from "@/lib/admin/dummy-data";
import { ProfileDetailView } from "@/components/admin/profiles/ProfileDetailView";

export default async function BrideProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = BRIDE_PROFILES.find((p) => p.id === id);
  if (!profile) notFound();
  return <ProfileDetailView profile={profile} />;
}
