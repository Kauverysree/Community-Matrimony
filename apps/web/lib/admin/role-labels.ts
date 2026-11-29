export function getAdminRoleLabel(roles: string[] = []): string {
  if (roles.includes("super_admin")) return "Super Admin";
  if (roles.includes("admin")) return "Admin";
  return "Admin";
}
