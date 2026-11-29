"use client";

import { Sheet } from "@/components/ui/sheet";
import { useAdminUIStore } from "@/lib/stores/admin-ui-store";
import { AdminSidebarBrand, NavLinks } from "@/components/layout/AdminSidebar";

export function AdminMobileSidebar() {
  const open = useAdminUIStore((s) => s.isMobileSidebarOpen);
  const close = useAdminUIStore((s) => s.closeMobileSidebar);

  return (
    <Sheet open={open} onOpenChange={(v) => (v ? undefined : close())} side="left">
      <AdminSidebarBrand collapsed={false} />
      <NavLinks collapsed={false} onNavigate={close} />
    </Sheet>
  );
}
