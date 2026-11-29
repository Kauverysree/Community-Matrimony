import { apiClient } from "@/lib/api/client";

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
}

export async function listRoles(): Promise<Role[]> {
  try {
    const { data } = await apiClient.get<Role[]>("/rbac/roles");
    return data;
  } catch {
    return [];
  }
}

export async function assignRoleToUser(userId: string, roleName: string): Promise<void> {
  await apiClient.post(`/rbac/users/${userId}/roles`, { role_name: roleName });
}

export async function assignPermissionToRole(roleName: string, permissionCode: string): Promise<void> {
  await apiClient.post(`/rbac/roles/${roleName}/permissions`, { permission_code: permissionCode });
}
