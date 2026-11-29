import { ALL_PROFILES } from "@/lib/admin/dummy-data";
import { buildProfileExtras } from "@/lib/admin/profile-extras";

export interface DocumentQueueItem {
  id: string;
  profileId: string;
  profileName: string;
  profilePhoto: string;
  gender: "bride" | "groom";
  documentName: string;
  status: "approved" | "pending" | "rejected";
  uploadedOn: string;
}

export const DOCUMENTS_QUEUE: DocumentQueueItem[] = ALL_PROFILES.slice(0, 40).flatMap((profile) => {
  const extras = buildProfileExtras(profile);
  return extras.documents.map((doc, i) => ({
    id: `${profile.id}-doc-${i}`,
    profileId: profile.profileId,
    profileName: profile.name,
    profilePhoto: profile.photo,
    gender: profile.gender,
    documentName: doc.name,
    status: doc.status,
    uploadedOn: doc.uploadedOn,
  }));
});
