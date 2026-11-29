import { apiClient } from "@/lib/api/client";

// Mirrors services/auth-service/app/schemas/audit_log.py::AuditLogResponse.
// Written only by the /admin (SQLAdmin) console's edit/delete actions - see
// app/core/admin.py's AuditedModelView. There is no actor name, IP address,
// or severity column; those were fabricated in the old mock UI.
export interface AuditLogEntry {
  id: string;
  actor_user_id: string | null;
  action: string;
  target_table: string;
  target_id: string;
  diff: Record<string, { old: unknown; new: unknown }> | { deleted: Record<string, unknown> } | null;
  created_at: string;
}

export async function listAuditLogs(params?: { target_table?: string; search?: string }): Promise<AuditLogEntry[]> {
  try {
    const { data } = await apiClient.get<AuditLogEntry[]>("/audit-logs", { params });
    return data;
  } catch {
    return [];
  }
}
