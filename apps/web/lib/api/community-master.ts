import { apiClient } from "@/lib/api/client";

// Shape returned by GET /api/v1/master/communities and
// GET /api/v1/master/communities/{id}/sub-communities (see
// services/auth-service/app/schemas/community_master.py). Backed by the
// `communities` / `sub_communities` PostgreSQL tables - not hardcoded.
export interface CommunityMaster {
  id: string;
  religion: string;
  name: string;
}

export interface SubCommunityMaster {
  id: string;
  community_id: string;
  name: string;
}

export async function listCommunities(): Promise<CommunityMaster[]> {
  const { data } = await apiClient.get<CommunityMaster[]>("/master/communities");
  return data;
}

export async function createCommunity(religion: string, name: string): Promise<CommunityMaster> {
  const { data } = await apiClient.post<CommunityMaster>("/master/communities", { religion, name });
  return data;
}

export async function deleteCommunity(communityId: string): Promise<void> {
  await apiClient.delete(`/master/communities/${communityId}`);
}

export async function listSubCommunities(communityId: string): Promise<SubCommunityMaster[]> {
  const { data } = await apiClient.get<SubCommunityMaster[]>(`/master/communities/${communityId}/sub-communities`);
  return data;
}

export async function createSubCommunity(communityId: string, name: string): Promise<SubCommunityMaster> {
  const { data } = await apiClient.post<SubCommunityMaster>(`/master/communities/${communityId}/sub-communities`, { name });
  return data;
}

export async function deleteSubCommunity(subCommunityId: string): Promise<void> {
  await apiClient.delete(`/master/sub-communities/${subCommunityId}`);
}

// Shape returned by GET /api/v1/master/{rasis,nakshatras,qualifications,
// occupations,states,districts} (see
// services/auth-service/app/schemas/master_list.py) - all backed by the
// `master_list_items` PostgreSQL table, not hardcoded.
export interface MasterListItem {
  id: string;
  name: string;
  parent: string | null;
}

// Admin-only shape from GET/POST/PATCH /api/v1/master/list-items - includes
// category and is_active, which the public per-domain GETs above omit since
// they already filter to one active category.
export interface MasterListItemAdmin extends MasterListItem {
  category: string;
  is_active: boolean;
}

export type MasterListCategory = "rasi" | "nakshatra" | "qualification" | "district" | "occupation" | "state";

export async function listRasis(): Promise<MasterListItem[]> {
  const { data } = await apiClient.get<MasterListItem[]>("/master/rasis");
  return data;
}

export async function listNakshatras(): Promise<MasterListItem[]> {
  const { data } = await apiClient.get<MasterListItem[]>("/master/nakshatras");
  return data;
}

export async function listQualifications(): Promise<MasterListItem[]> {
  const { data } = await apiClient.get<MasterListItem[]>("/master/qualifications");
  return data;
}

export async function listOccupations(): Promise<MasterListItem[]> {
  const { data } = await apiClient.get<MasterListItem[]>("/master/occupations");
  return data;
}

export async function listStates(): Promise<MasterListItem[]> {
  const { data } = await apiClient.get<MasterListItem[]>("/master/states");
  return data;
}

export async function listDistricts(state: string): Promise<MasterListItem[]> {
  const { data } = await apiClient.get<MasterListItem[]>("/master/districts", { params: { state } });
  return data;
}

// Admin CRUD for the Education/Occupation/Locations master-data screens -
// unlike the domain-specific GETs above, these include disabled rows and
// require the "master:manage" permission (admin/super_admin).
export async function listMasterItemsAdmin(category: MasterListCategory): Promise<MasterListItemAdmin[]> {
  const { data } = await apiClient.get<MasterListItemAdmin[]>("/master/list-items", { params: { category } });
  return data;
}

export async function createMasterItem(
  category: MasterListCategory,
  name: string,
  parent?: string,
): Promise<MasterListItemAdmin> {
  const { data } = await apiClient.post<MasterListItemAdmin>("/master/list-items", { category, name, parent });
  return data;
}

export async function updateMasterItem(
  itemId: string,
  payload: { name?: string; is_active?: boolean },
): Promise<MasterListItemAdmin> {
  const { data } = await apiClient.patch<MasterListItemAdmin>(`/master/list-items/${itemId}`, payload);
  return data;
}

export async function deleteMasterItem(itemId: string): Promise<void> {
  await apiClient.delete(`/master/list-items/${itemId}`);
}
