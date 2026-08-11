import { notFound } from "next/navigation";

import { BRIDE_PROFILES } from "@/lib/admin/dummy-data";
import { ProfileEditView } from "@/components/admin/profiles/ProfileEditView";

export default async function EditBrideProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = BRIDE_PROFILES.find((p) => p.id === id);
  if (!profile) notFound();
  return <ProfileEditView profile={profile} />;
}
