import { notFound } from "next/navigation";

import { GROOM_PROFILES } from "@/lib/admin/dummy-data";
import { ProfileEditView } from "@/components/admin/profiles/ProfileEditView";

export default async function EditGroomProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = GROOM_PROFILES.find((p) => p.id === id);
  if (!profile) notFound();
  return <ProfileEditView profile={profile} />;
}
