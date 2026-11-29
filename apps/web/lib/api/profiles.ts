import { apiClient } from "@/lib/api/client";
import type { Gender, Profile } from "@/lib/admin/dummy-data";
import type { MatchItem } from "@/lib/api/discovery";

// Shape returned by GET /api/v1/profiles (list) - see
// services/auth-service/app/schemas/profile.py::ProfileListItem.
export interface ApiProfileListItem {
  id: string;
  profile_code: string;
  profile_type: "bride" | "groom";
  status: "pending_approval" | "approved" | "rejected";
  name: string;
  mobile_number: string | null;
  email: string | null;
  community: string | null;
  district: string | null;
  place: string | null;
  religion: string | null;
  occupation: string | null;
  date_of_birth: string | null;
  state: string | null;
  created_at: string;
  selfie_url: string | null;
  is_selfie_verified: boolean;
  selfie_status: "pending_review" | "approved" | "rejected";
  /** Admin's reason when selfie_status is "rejected". */
  selfie_rejection_reason?: string | null;
  selfie_verified_at?: string | null;
}

// Full shape returned by POST/GET/PATCH /api/v1/profiles/{id} - see
// ProfileResponse in the same schema file. Superset of ApiProfileListItem.
export interface ApiProfile extends ApiProfileListItem {
  created_by: string | null;
  date_of_birth: string | null;
  height: string | null;
  weight: string | null;
  marital_status: string | null;
  mother_tongue: string | null;
  caste: string | null;
  sub_caste: string | null;
  gothram: string | null;
  rasi: string | null;
  nakshatra: string | null;
  birth_time: string | null;
  birth_place: string | null;
  lagnam: string | null;
  alternate_mobile: string | null;
  address: string | null;
  state: string | null;
  pincode: string | null;
  highest_qualification: string | null;
  college: string | null;
  university: string | null;
  company: string | null;
  designation: string | null;
  annual_income: string | null;
  work_location: string | null;
  father_name: string | null;
  mother_name: string | null;
  father_occupation: string | null;
  mother_occupation: string | null;
  brothers_count: number | null;
  sisters_count: number | null;
  family_type: string | null;
  family_status: string | null;
  native_place: string | null;
  partner_age_range: string | null;
  partner_height: string | null;
  partner_education: string | null;
  partner_occupation: string | null;
  partner_community: string | null;
  partner_religion: string | null;
  partner_marital_status: string | null;
  partner_country: string | null;
  partner_state: string | null;
  profile_picture_url: string | null;
  cover_photo_url: string | null;
  biodata_pdf_url: string | null;
  horoscope_pdf_url: string | null;
  selfie_url: string | null;
  is_selfie_verified: boolean;
  selfie_verified_at: string | null;
  updated_at: string;
  // Module 02 - about, privacy controls, activity, server-side completion.
  about_me: string | null;
  hobbies: string | null;
  show_photos_to: "everyone" | "accepted_interests";
  hide_from_community: boolean;
  horoscope_requires_approval: boolean;
  last_active_at: string | null;
  completion_percent: number;
  /** Section key -> every field in that section is filled (see
   *  auth-service COMPLETION_SECTIONS). Keys: personal, contact, education,
   *  family, about, partner, photos. */
  completion_sections?: Record<string, boolean>;
}

export type ProfileCreatePayload = Partial<
  Omit<ApiProfile, "id" | "profile_code" | "status" | "created_by" | "created_at" | "updated_at" | "completion_percent" | "completion_sections" | "last_active_at">
> & {
  profile_type: "bride" | "groom";
  name: string;
  password: string;
  // In-app camera capture (see SelfieCapture.tsx) - required, a JPEG data
  // URL ("data:image/jpeg;base64,..."). The backend rejects create requests
  // without one (see auth-service ProfileCreateRequest.selfie_base64).
  selfie_base64: string;
};

// Masked shape returned by GET /profiles/{id}/browse when the viewer hasn't
// had their interest accepted by this profile yet - see auth-service
// ProfileBrowseResponse. Only ever has these four fields, nothing else.
export interface ProfileBrowseView {
  id: string;
  profile_code: string;
  profile_type: "bride" | "groom";
  name: string;
}

export async function listProfiles(params?: {
  profile_type?: "bride" | "groom";
  community?: string;
  district?: string;
  place?: string;
  status?: string;
  search?: string;
  selfie_status?: "pending_review" | "approved" | "rejected";
}): Promise<ApiProfileListItem[]> {
  try {
    const { data } = await apiClient.get<ApiProfileListItem[]>("/profiles", { params });
    return data;
  } catch {
    return [];
  }
}

export async function getProfile(id: string): Promise<ApiProfile> {
  const { data } = await apiClient.get<ApiProfile>(`/profiles/${id}`);
  return data;
}

export async function createProfile(payload: ProfileCreatePayload): Promise<ApiProfile> {
  const { data } = await apiClient.post<ApiProfile>("/profiles", payload);
  return data;
}

export async function updateProfile(id: string, payload: Partial<ProfileCreatePayload> & { status?: string }): Promise<ApiProfile> {
  const { data } = await apiClient.patch<ApiProfile>(`/profiles/${id}`, payload);
  return data;
}

export async function deleteProfile(id: string): Promise<void> {
  await apiClient.delete(`/profiles/${id}`);
}

export async function verifySelfie(id: string): Promise<ApiProfile> {
  const { data } = await apiClient.post<ApiProfile>(`/profiles/${id}/verify-selfie`);
  return data;
}

export async function rejectSelfie(id: string, reason?: string): Promise<ApiProfile> {
  const { data } = await apiClient.post<ApiProfile>(`/profiles/${id}/reject-selfie`, reason ? { reason } : undefined);
  return data;
}

// Self-service - the logged-in bride/groom's own profile (see auth-service
// GET/PATCH /profiles/me). Always the full shape: no masking, since it's the
// viewer's own data.
export async function getMyProfile(): Promise<ApiProfile> {
  const { data } = await apiClient.get<ApiProfile>("/profiles/me");
  return data;
}

export async function updateMyProfile(payload: Partial<ProfileCreatePayload>): Promise<ApiProfile> {
  const { data } = await apiClient.patch<ApiProfile>("/profiles/me", payload);
  return data;
}

export async function updateMySelfie(imageBase64: string): Promise<ApiProfile> {
  const { data } = await apiClient.post<ApiProfile>("/profiles/me/selfie", { image_base64: imageBase64 });
  return data;
}

// Clears the current selfie (back to "Not Submitted") - does not delete any
// past capture, see getMySelfieHistory.
export async function removeMySelfie(): Promise<ApiProfile> {
  const { data } = await apiClient.delete<ApiProfile>("/profiles/me/selfie");
  return data;
}

export interface SelfieHistoryItem {
  url: string;
  captured_at: string;
}

// Every selfie ever captured for this profile, newest first (see
// auth-service ProfileService.get_my_selfie_history - media_assets rows in
// S3, plus any legacy local captures not yet migrated).
export async function getMySelfieHistory(): Promise<SelfieHistoryItem[]> {
  const { data } = await apiClient.get<SelfieHistoryItem[]>("/profiles/me/selfie-history");
  return data;
}

// Member-to-member browsing - full profile only once the viewer's own
// profile has a mutually-accepted interest with this one (see
// auth-service ProfileService.browse). No live page consumes this yet
// (matches/search are still mock-only); exposed here so that page has a
// real API to call when it's built.
export async function browseProfile(id: string): Promise<ApiProfile | ProfileBrowseView> {
  const { data } = await apiClient.get<ApiProfile | ProfileBrowseView>(`/profiles/${id}/browse`);
  return data;
}

// Member-facing "find someone to message" search - see auth-service
// ProfileService.browse_search / GET /profiles/browse. Masked (name +
// user_id only), gated on profiles:browse (every regular member already
// holds this), unlike the staff-only GET /profiles list/search.
export interface ProfileBrowseSearchResult {
  id: string;
  profile_code: string;
  profile_type: "bride" | "groom";
  name: string;
  user_id: string | null;
}

export async function browseSearchProfiles(search: string): Promise<ProfileBrowseSearchResult[]> {
  if (!search.trim()) return [];
  const { data } = await apiClient.get<ProfileBrowseSearchResult[]>("/profiles/browse", { params: { search } });
  return data;
}

// Reverse lookup: turns a chat conversation's bare auth-service user_id
// into a display name (chat-service itself has no notion of names).
export async function resolveProfilesByUserIds(userIds: string[]): Promise<ProfileBrowseSearchResult[]> {
  if (userIds.length === 0) return [];
  const { data } = await apiClient.get<ProfileBrowseSearchResult[]>("/profiles/browse", {
    params: { user_ids: userIds.join(",") },
  });
  return data;
}

// Member interests - auth-service app/api/v1/interests.py (proxy to
// approval-service, which stores them).

export type InterestStatusValue = "pending" | "accepted" | "declined" | "withdrawn";

export interface Interest {
  id: string;
  sender_profile_id: string;
  receiver_profile_id: string;
  sender_user_id: string;
  receiver_user_id: string;
  status: InterestStatusValue;
  message: string | null;
  responded_at: string | null;
  created_at: string;
}

export interface MyInterest extends Interest {
  direction: "sent" | "received";
  /** The other member's card; null if that profile is no longer listed. */
  other: MatchItem | null;
}

export interface DefaultInterestMessage {
  message: string;
  max_length: number;
}

/** An empty/omitted message is stored as the server's default text. */
export async function sendInterest(profileId: string, message?: string | null): Promise<Interest> {
  const { data } = await apiClient.post<Interest>(`/profiles/${profileId}/interest`, { message: message ?? null });
  return data;
}

export async function respondToInterest(interestId: string, accept: boolean): Promise<Interest> {
  const { data } = await apiClient.post<Interest>(`/interests/${interestId}/${accept ? "accept" : "decline"}`);
  return data;
}

export async function withdrawInterest(interestId: string): Promise<Interest> {
  const { data } = await apiClient.post<Interest>(`/interests/${interestId}/withdraw`);
  return data;
}

export async function listMyInterests(direction?: "sent" | "received"): Promise<MyInterest[]> {
  const { data } = await apiClient.get<MyInterest[]>("/interests/mine", { params: direction ? { direction } : undefined });
  return data;
}

export async function getDefaultInterestMessage(): Promise<DefaultInterestMessage> {
  const { data } = await apiClient.get<DefaultInterestMessage>("/interests/default-message");
  return data;
}

export async function getProfileStats(): Promise<{ total: number; bride: number; groom: number }> {
  try {
    const { data } = await apiClient.get<{ total: number; bride: number; groom: number }>("/profiles/stats");
    return data;
  } catch {
    return { total: 0, bride: 0, groom: 0 };
  }
}

function computeAge(dob: string | null): number {
  if (!dob) return 0;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age--;
  return Math.max(0, age);
}

// Backend only tracks pending_approval/approved/rejected (see
// ProfileUpdateRequest); the existing admin UI's ProfileStatus type also has
// "active"/"inactive" for a live/suspended profile. "approved" maps to the
// UI's "active" (a live, browsable profile) and "rejected" to "inactive" -
// there's no real "suspended" concept without a moderation-suspend flow,
// which doesn't exist server-side, so the UI's Suspend action was removed
// (see ProfileManagementView) rather than mapped to something fake.
function mapStatus(status: ApiProfile["status"]): Profile["status"] {
  if (status === "approved") return "active";
  if (status === "rejected") return "inactive";
  return "pending_approval";
}

/**
 * Adapts a real backend profile onto the existing UI's `Profile` shape
 * (lib/admin/dummy-data.ts) so the already-built table/filter/export
 * components can render real data without a UI rewrite. Fields with no
 * backend equivalent (subscription tier, verification, aadhaar/pan upload
 * status) are set to their honest "not yet granted" default - never a
 * fabricated per-record value - because no Subscription or Document
 * Verification domain exists in the backend yet.
 */
export function toUiProfile(p: ApiProfileListItem | ApiProfile): Profile {
  const full = p as Partial<ApiProfile>;
  return {
    id: p.id,
    profileId: p.profile_code,
    gender: p.profile_type as Gender,
    name: p.name,
    age: computeAge(full.date_of_birth ?? null),
    dob: full.date_of_birth ?? "",
    height: full.height ?? "",
    maritalStatus: full.marital_status ?? "",
    community: p.community ?? "",
    religion: p.religion ?? "",
    caste: full.caste ?? "",
    subCaste: full.sub_caste ?? "",
    motherTongue: full.mother_tongue ?? "",
    state: full.state ?? "",
    district: p.district ?? "",
    city: p.place ?? "",
    education: full.highest_qualification ?? "",
    occupation: p.occupation ?? "",
    company: full.company ?? "",
    income: full.annual_income ?? "",
    subscription: "Free",
    verification: "pending",
    status: mapStatus(p.status),
    profileCompletion: 0,
    horoscopeUploaded: !!full.profile_picture_url,
    aadhaarPending: true,
    panPending: true,
    // profile_picture_url is never actually populated anywhere yet (see
    // ProfileSyncClient/create flow) - the selfie is the only real captured
    // photo on file, so it's the fallback rather than showing a blank avatar.
    photo: full.profile_picture_url ?? full.selfie_url ?? "",
    registeredOn: p.created_at,
    phone: p.mobile_number ?? "",
    email: p.email ?? "",
    selfiePhoto: full.selfie_url ?? null,
    selfieVerified: full.is_selfie_verified ?? undefined,
    selfieStatus: full.selfie_status ? mapSelfieStatus(full.selfie_status) : undefined,
  };
}

function mapSelfieStatus(status: ApiProfile["selfie_status"]): Profile["selfieStatus"] {
  if (status === "approved") return "verified";
  if (status === "rejected") return "rejected";
  return "pending";
}

// ---------------------------------------------------------------------------
// Module 02 - gallery photos, horoscope upload, access requests
// (auth-service app/api/v1/profile_media.py)
// ---------------------------------------------------------------------------

export interface ProfilePhoto {
  id: string;
  profile_id: string;
  url: string;
  status: "pending_review" | "approved" | "rejected";
  is_primary: boolean;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export async function listMyPhotos(): Promise<ProfilePhoto[]> {
  const { data } = await apiClient.get<ProfilePhoto[]>("/profiles/me/photos");
  return data;
}

export async function uploadMyPhoto(imageBase64: string): Promise<ProfilePhoto> {
  const { data } = await apiClient.post<ProfilePhoto>("/profiles/me/photos", { image_base64: imageBase64 });
  return data;
}

export async function setMyPrimaryPhoto(photoId: string): Promise<ProfilePhoto> {
  const { data } = await apiClient.post<ProfilePhoto>(`/profiles/me/photos/${photoId}/primary`);
  return data;
}

export async function deleteMyPhoto(photoId: string): Promise<void> {
  await apiClient.delete(`/profiles/me/photos/${photoId}`);
}

export async function uploadMyHoroscope(fileBase64: string): Promise<ApiProfile> {
  const { data } = await apiClient.post<ApiProfile>("/profiles/me/horoscope", { file_base64: fileBase64 });
  return data;
}

export async function removeMyHoroscope(): Promise<ApiProfile> {
  const { data } = await apiClient.delete<ApiProfile>("/profiles/me/horoscope");
  return data;
}

export interface MediaStats {
  photo_requests_pending: number;
  horoscope_requests_pending: number;
  photos_uploaded: number;
  photos_limit: number;
  horoscope_uploaded: boolean;
}

export async function getMyMediaStats(): Promise<MediaStats> {
  const { data } = await apiClient.get<MediaStats>("/profiles/me/media-stats");
  return data;
}

export type AccessRequestKind = "photo" | "horoscope";
export type AccessRequestStatus = "pending" | "approved" | "declined";

export interface AccessRequestParty {
  id: string;
  profile_code: string;
  profile_type: "bride" | "groom";
  name: string;
  photo_url: string | null;
}

export interface AccessRequest {
  id: string;
  kind: AccessRequestKind;
  status: AccessRequestStatus;
  created_at: string;
  responded_at: string | null;
  requester: AccessRequestParty;
  target: AccessRequestParty;
}

export async function listMyAccessRequests(params?: {
  direction?: "received" | "sent";
  kind?: AccessRequestKind;
  status?: AccessRequestStatus;
}): Promise<AccessRequest[]> {
  const { data } = await apiClient.get<AccessRequest[]>("/profiles/me/access-requests", { params });
  return data;
}

export async function respondToAccessRequest(requestId: string, accept: boolean): Promise<AccessRequest> {
  const { data } = await apiClient.post<AccessRequest>(`/profiles/me/access-requests/${requestId}/respond`, { accept });
  return data;
}

export async function requestProfileAccess(profileId: string, kind: AccessRequestKind): Promise<AccessRequest> {
  const { data } = await apiClient.post<AccessRequest>(`/profiles/${profileId}/access-requests`, { kind });
  return data;
}

// Admin photo-approval queue (/admin/photo-approval).
export interface PhotoReviewItem extends ProfilePhoto {
  profile_code: string;
  profile_name: string;
  profile_type: "bride" | "groom";
}

export async function listPhotosForReview(status: ProfilePhoto["status"] = "pending_review"): Promise<PhotoReviewItem[]> {
  const { data } = await apiClient.get<PhotoReviewItem[]>("/profiles/photos/review", { params: { status } });
  return data;
}

export async function approvePhoto(photoId: string): Promise<ProfilePhoto> {
  const { data } = await apiClient.post<ProfilePhoto>(`/profiles/photos/${photoId}/approve`);
  return data;
}

export async function rejectPhoto(photoId: string, reason?: string): Promise<ProfilePhoto> {
  const { data } = await apiClient.post<ProfilePhoto>(`/profiles/photos/${photoId}/reject`, { reason });
  return data;
}

/** Read a File picked from an <input type="file"> as a base64 data URL. */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}
