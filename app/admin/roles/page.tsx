"use client";

import * as React from "react";
import { toast } from "sonner";

import { assignPermissionToRole, listRoles, type Role } from "@/lib/api/rbac";
import { extractApiErrorMessage } from "@/lib/api/client";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

export default function RolesPage() {
  const [roles, setRoles] = React.useState<Role[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [granting, setGranting] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setRoles(await listRoles());
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, "Could not load roles & permissions"));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  // There's no GET /rbac/permissions endpoint (only create), so the
  // permission universe shown here is the real, actually-granted union
  // across every role - not a fabricated fixed list.
  const allPermissions = React.useMemo(
    () => Array.from(new Set(roles.flatMap((r) => r.permissions))).sort(),
    [roles],
  );

  const grant = async (roleName: string, permissionCode: string) => {
    const key = `${roleName}::${permissionCode}`;
    setGranting(key);
    try {
      await assignPermissionToRole(roleName, permissionCode);
      toast.success(`Granted ${permissionCode} to ${roleName}`);
      await load();
    } catch (error) {
      toast.error(extractApiErrorMessage(error, "Could not grant permission"));
    } finally {
      setGranting(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Roles & Permissions" }]} />
      <div>
        <h1 className="heading-section">Roles & Permissions</h1>
        <p className="text-muted">Control what each role can view and manage.</p>
      </div>

      {loadError && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {loadError} <button className="underline" onClick={() => load()}>Retry</button>
        </div>
      )}

      {!loading && !loadError && (
        <div className="flex flex-wrap gap-2">
          {roles.map((role) => (
            <Badge key={role.id} variant="outline">{role.name}</Badge>
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="sticky left-0 z-10 bg-admin-surface-2/95 px-4 py-3">Permission</th>
                {roles.map((role) => (
                  <th key={role.id} className="px-3 py-3 text-center">{role.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={roles.length + 1} className="px-4 py-12 text-center text-sm text-zinc-400">Loading…</td></tr>
              )}
              {!loading && !loadError && allPermissions.map((perm) => (
                <tr key={perm} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                  <td className="sticky left-0 z-10 bg-admin-surface px-4 py-2.5 font-mono text-xs text-zinc-700 dark:text-zinc-200">{perm}</td>
                  {roles.map((role) => {
                    const granted = role.permissions.includes(perm);
                    const key = `${role.name}::${perm}`;
                    return (
                      <td key={key} className="px-3 py-2.5 text-center">
                        <Checkbox
                          checked={granted}
                          disabled={granted || granting === key}
                          title={granted ? "Revoking isn't available yet" : "Grant this permission"}
                          onChange={() => !granted && grant(role.name, perm)}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!loading && !loadError && allPermissions.length === 0 && (
                <tr><td colSpan={roles.length + 1} className="px-4 py-12 text-center text-sm text-zinc-400">No records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
