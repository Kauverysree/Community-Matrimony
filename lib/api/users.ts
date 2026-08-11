import { apiClient } from "@/lib/api/client";
import type { AuthUser } from "@/lib/stores/auth-store";

export async function listUsers(): Promise<AuthUser[]> {
  const { data } = await apiClient.get<AuthUser[]>("/users");
  return data;
}

export async function setUserActive(userId: string, isActive: boolean): Promise<AuthUser> {
  const { data } = await apiClient.patch<AuthUser>(`/users/${userId}/status`, { is_active: isActive });
  return data;
}
