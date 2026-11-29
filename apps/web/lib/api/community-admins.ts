import { apiClient } from "@/lib/api/client";

// Shape returned by GET /api/v1/users (see
// services/auth-service/app/schemas/user.py::UserResponse). A "community
// admin" isn't a separate table - it's a User holding the "admin" role with
// community/district/place set (see AuthService.create_scoped_admin).
export interface CommunityAdminUser {
  id: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  roles: string[];
  community: string | null;
  district: string | null;
  place: string | null;
  full_name: string | null;
  username: string | null;
  religion: string | null;
  sub_community: string | null;
  office_code: string | null;
  office_name: string | null;
  created_at: string;
}

export async function listCommunityAdmins(): Promise<CommunityAdminUser[]> {
  try {
    const { data } = await apiClient.get<CommunityAdminUser[]>("/users");
    return data.filter((u) => u.roles.includes("admin") && !!u.community);
  } catch {
    return [];
  }
}

export interface CreateCommunityAdminPayload {
  email: string;
  password: string;
  phone?: string;
  community: string;
  district: string;
  place: string;
  full_name: string;
  username: string;
  religion: string;
  sub_community: string;
  office_code?: string;
  office_name?: string;
}

export async function createCommunityAdmin(payload: CreateCommunityAdminPayload): Promise<CommunityAdminUser> {
  const { data } = await apiClient.post<CommunityAdminUser>("/auth/admin", payload);
  return data;
}

export async function setCommunityAdminActive(userId: string, isActive: boolean): Promise<CommunityAdminUser> {
  const { data } = await apiClient.patch<CommunityAdminUser>(`/users/${userId}/status`, { is_active: isActive });
  return data;
}

export async function deleteCommunityAdmin(userId: string): Promise<void> {
  await apiClient.delete(`/users/${userId}`);
}
