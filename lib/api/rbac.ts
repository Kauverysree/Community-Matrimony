import { apiClient } from "@/lib/api/client";

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
}

export async function listRoles(): Promise<Role[]> {
  const { data } = await apiClient.get<Role[]>("/rbac/roles");
  return data;
}

export async function assignRoleToUser(userId: string, roleName: string): Promise<void> {
  await apiClient.post(`/rbac/users/${userId}/roles`, { role_name: roleName });
}
