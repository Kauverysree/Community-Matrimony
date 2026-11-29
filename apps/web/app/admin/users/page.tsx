"use client";

import { useEffect, useState } from "react";

import { extractApiErrorMessage } from "@/lib/api/client";
import { assignRoleToUser, listRoles, type Role } from "@/lib/api/rbac";
import { listUsers, setUserActive } from "@/lib/api/users";
import type { AuthUser } from "@/lib/stores/auth-store";
import { Select } from "@/components/ui/select";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  function loadUsers() {
    listUsers()
      .then(setUsers)
      .catch((err) => setError(extractApiErrorMessage(err, "Could not load users")));
  }

  useEffect(() => {
    loadUsers();
    listRoles()
      .then(setRoles)
      .catch(() => {
        /* role dropdown just won't populate; the rest of the page still works */
      });
  }, []);

  async function handleToggleActive(user: AuthUser) {
    setBusyUserId(user.id);
    setError(null);
    try {
      await setUserActive(user.id, !user.is_active);
      loadUsers();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Could not update account status"));
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleAssignRole(user: AuthUser, roleName: string) {
    if (!roleName || user.roles.includes(roleName)) return;
    setBusyUserId(user.id);
    setError(null);
    try {
      await assignRoleToUser(user.id, roleName);
      loadUsers();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Could not assign role"));
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-zinc-900">Manage Users</h1>

      {error && (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 text-xs font-semibold uppercase text-zinc-500">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Assign role</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t border-zinc-100">
                <td className="px-4 py-3 font-medium text-zinc-900">{user.email}</td>
                <td className="px-4 py-3 text-zinc-600">{user.roles.join(", ")}</td>
                <td className="px-4 py-3">
                  <span
                    className={
                      user.is_active
                        ? "rounded-full bg-pink-100 px-2 py-1 text-xs font-medium text-pink-700"
                        : "rounded-full bg-rose-100 px-2 py-1 text-xs font-medium text-rose-700"
                    }
                  >
                    {user.is_active ? "Active" : "Suspended"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <Select
                    defaultValue=""
                    disabled={busyUserId === user.id}
                    onChange={(event) => handleAssignRole(user, event.target.value)}
                    className="h-9 text-sm"
                  >
                    <option value="" disabled>
                      Add role...
                    </option>
                    {roles
                      .filter((role) => !user.roles.includes(role.name))
                      .map((role) => (
                        <option key={role.id} value={role.name}>
                          {role.name}
                        </option>
                      ))}
                  </Select>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    disabled={busyUserId === user.id}
                    onClick={() => handleToggleActive(user)}
                    className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
                  >
                    {user.is_active ? "Suspend" : "Reactivate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
