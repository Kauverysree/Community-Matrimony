"use client";

import * as React from "react";
import { toast } from "sonner";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

const ROLES = ["Super Admin", "Admin", "Moderator", "Verification Officer", "Support", "Accountant"];

const PERMISSIONS = [
  "View Dashboard",
  "Manage Bride Profiles",
  "Manage Groom Profiles",
  "Approve/Reject Profiles",
  "Verify Documents",
  "Manage Subscriptions & Plans",
  "Manage Payments & Refunds",
  "Manage Master Data",
  "Send Notifications",
  "Manage CMS Content",
  "Manage Advertisements",
  "View Reports",
  "Manage Roles & Permissions",
  "View Audit Logs",
  "Manage Support Tickets",
];

function defaultGrant(role: string, permission: string) {
  if (role === "Super Admin") return true;
  if (role === "Admin") return permission !== "Manage Roles & Permissions";
  if (role === "Verification Officer") return ["View Dashboard", "Approve/Reject Profiles", "Verify Documents"].includes(permission);
  if (role === "Support") return ["View Dashboard", "Manage Support Tickets", "Send Notifications"].includes(permission);
  if (role === "Accountant") return ["View Dashboard", "Manage Payments & Refunds", "View Reports"].includes(permission);
  return ["View Dashboard", "Manage Bride Profiles", "Manage Groom Profiles"].includes(permission);
}

export default function RolesPage() {
  const [matrix, setMatrix] = React.useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const role of ROLES) for (const perm of PERMISSIONS) init[`${role}::${perm}`] = defaultGrant(role, perm);
    return init;
  });

  const toggle = (key: string) => {
    setMatrix((prev) => ({ ...prev, [key]: !prev[key] }));
    toast.success("Permission updated");
  };

  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb items={[{ label: "Roles & Permissions" }]} />
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Roles & Permissions</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Control what each admin role can view and manage.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {ROLES.map((role) => (
          <Badge key={role} variant="outline">{role}</Badge>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-admin-border bg-admin-surface-2/60 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="sticky left-0 z-10 bg-admin-surface-2/95 px-4 py-3">Permission</th>
                {ROLES.map((role) => (
                  <th key={role} className="px-3 py-3 text-center">{role}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((perm) => (
                <tr key={perm} className="border-b border-admin-border last:border-0 hover:bg-admin-surface-2/40">
                  <td className="sticky left-0 z-10 bg-admin-surface px-4 py-2.5 font-medium text-zinc-700 dark:text-zinc-200">{perm}</td>
                  {ROLES.map((role) => {
                    const key = `${role}::${perm}`;
                    return (
                      <td key={key} className="px-3 py-2.5 text-center">
                        <Checkbox checked={matrix[key]} onChange={() => toggle(key)} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
