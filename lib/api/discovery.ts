import { apiClient } from "@/lib/api/client";

// Member dashboard discovery - auth-service app/api/v1/discovery.py.
// Every list is opposite-type + preference-filtered on the server from
// the signed-in member's own profile (bride → grooms, groom → brides).

export interface MatchItem {
  id: string;
  profile_code: string;
  profile_type: "bride" | "groom";
  name: string;
  age: number | null;
  height: string | null;
  highest_qualification: string | null;
  occupation: string | null;
  annual_income: string | null;
  location: string | null;
  district: string | null;
  state: string | null;
  religion: string | null;
  community: string | null;
  caste: string | null;
  mother_tongue: string | null;
  marital_status: string | null;
  rasi: string | null;
  nakshatra: string | null;
  /** Server-computed 0-99 preference match (see DiscoveryService.compatibility_score). */
  compatibility: number;
  is_selfie_verified: boolean;
  photo_url: string | null;
  /** The member has a photo but restricted it to accepted interests. */
  photo_locked: boolean;
  is_online: boolean;
  last_active_at: string | null;
  created_at: string;
  added_on: "Today" | "Yesterday" | "This Week" | "Earlier";
  interest_id?: string | null;
  /** Search results / interests: the viewer's interest with this member. */
  interest_status?: InterestStatus | null;
  interest_direction?: "sent" | "received" | null;
  /** Only present once an interest is accepted (for the Message link). */
  user_id?: string | null;
  matched_at?: string | null;
  viewed_at?: string | null;
  view_count?: number | null;
}

export interface RecommendationsResponse {
  /** false when nothing matched the member's partner preferences and the
   *  server fell back to all approved opposite-type profiles. */
  preference_filtered: boolean;
  items: MatchItem[];
}

export interface DashboardStats {
  new_matches: number;
  interests_received: number;
  interests_sent: number;
  mutual_matches: number;
  profile_visitors_week: number;
  photo_requests_pending: number;
  profile_completion: number;
}

export type NewMatchWindow = "today" | "yesterday" | "week";

export async function getRecommendations(limit = 12): Promise<RecommendationsResponse> {
  const { data } = await apiClient.get<RecommendationsResponse>("/profiles/discovery/recommendations", { params: { limit } });
  return data;
}

export async function getNewMatches(window: NewMatchWindow = "week", limit = 12): Promise<MatchItem[]> {
  const { data } = await apiClient.get<MatchItem[]>("/profiles/discovery/new", { params: { window, limit } });
  return data;
}

export async function getRecentlyJoined(limit = 8): Promise<MatchItem[]> {
  const { data } = await apiClient.get<MatchItem[]>("/profiles/discovery/recently-joined", { params: { limit } });
  return data;
}

export async function getMutualMatches(limit = 12): Promise<MatchItem[]> {
  const { data } = await apiClient.get<MatchItem[]>("/profiles/discovery/mutual", { params: { limit } });
  return data;
}

export async function getMyVisitors(limit = 12): Promise<MatchItem[]> {
  const { data } = await apiClient.get<MatchItem[]>("/profiles/me/visitors", { params: { limit } });
  return data;
}

export async function getProfilesIViewed(limit = 12): Promise<MatchItem[]> {
  const { data } = await apiClient.get<MatchItem[]>("/profiles/me/viewed", { params: { limit } });
  return data;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const { data } = await apiClient.get<DashboardStats>("/profiles/me/dashboard-stats");
  return data;
}

/** "5m ago" / "2h ago" / "3d ago" for timestamps rendered on the dashboard. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

// ---------------------------------------------------------------------------
// Member profile page (GET /profiles/{id}/browse - MemberProfileView)
// ---------------------------------------------------------------------------

export type InterestStatus = "none" | "pending" | "accepted" | "declined" | "withdrawn";

export interface InterestState {
  status: InterestStatus;
  id: string | null;
  direction: "sent" | "received" | null;
  message: string | null;
}

export interface MemberProfileView extends MatchItem {
  is_self: boolean;
  /** Preference checks this member passes for the viewer, strongest first
   *  (auth-service discovery_service.match_checks). Empty on your own profile. */
  match_highlights?: string[];
  /** Contact + family details are null until an interest is accepted. */
  locked: boolean;
  photo_visible: boolean;
  horoscope_visible: boolean;
  photos: string[];
  user_id: string | null;
  about_me: string | null;
  hobbies: string | null;
  weight: string | null;
  sub_caste: string | null;
  gothram: string | null;
  college: string | null;
  university: string | null;
  company: string | null;
  designation: string | null;
  work_location: string | null;
  family_type: string | null;
  family_status: string | null;
  native_place: string | null;
  brothers_count: number | null;
  sisters_count: number | null;
  partner_age_range: string | null;
  partner_height: string | null;
  partner_education: string | null;
  partner_occupation: string | null;
  partner_community: string | null;
  partner_religion: string | null;
  partner_marital_status: string | null;
  partner_country: string | null;
  partner_state: string | null;
  completion_percent: number;
  lagnam: string | null;
  birth_time: string | null;
  birth_place: string | null;
  horoscope_pdf_url: string | null;
  date_of_birth: string | null;
  mobile_number: string | null;
  alternate_mobile: string | null;
  email: string | null;
  address: string | null;
  pincode: string | null;
  father_name: string | null;
  mother_name: string | null;
  father_occupation: string | null;
  mother_occupation: string | null;
  interest: InterestState;
  photo_access_status: "pending" | "approved" | "declined" | null;
  horoscope_access_status: "pending" | "approved" | "declined" | null;
}

// ---------------------------------------------------------------------------
// Member search (GET /profiles/search, /profiles/search/options)
// ---------------------------------------------------------------------------

export interface SearchResponse {
  items: MatchItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface RangeOption {
  min: number | null;
  max: number | null;
}

/** Values that really exist among the approved profiles the viewer can see. */
export interface SearchOptions {
  religion: string[];
  caste: string[];
  mother_tongue: string[];
  marital_status: string[];
  education: string[];
  occupation: string[];
  state: string[];
  district: string[];
  rasi: string[];
  nakshatra: string[];
  age: RangeOption;
  height_cm: RangeOption;
  total_profiles: number;
}

export async function searchProfiles(params: Record<string, string | number>): Promise<SearchResponse> {
  const { data } = await apiClient.get<SearchResponse>("/profiles/search", { params });
  return data;
}

export async function getSearchOptions(): Promise<SearchOptions> {
  const { data } = await apiClient.get<SearchOptions>("/profiles/search/options");
  return data;
}

export async function getMemberProfile(id: string): Promise<MemberProfileView> {
  const { data } = await apiClient.get<MemberProfileView>(`/profiles/${id}/browse`);
  return data;
}
