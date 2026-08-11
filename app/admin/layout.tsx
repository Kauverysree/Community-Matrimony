import { Toaster } from "sonner";

import { AdminGuard } from "@/components/auth/admin-guard";
import { ThemeProvider } from "@/components/theme-provider";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminMobileSidebar } from "@/components/layout/AdminMobileSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { AdminFooter } from "@/components/layout/AdminFooter";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGuard>
      <ThemeProvider defaultTheme="light" storageKey="cm_admin_theme">
        <div className="admin-scope flex min-h-screen bg-admin-bg text-zinc-900 dark:text-zinc-100">
          <AdminSidebar />
          <AdminMobileSidebar />
          <div className="flex min-h-screen flex-1 flex-col">
            <AdminHeader />
            <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
            <AdminFooter />
          </div>
        </div>
        <Toaster richColors position="top-right" />
      </ThemeProvider>
    </AdminGuard>
  );
}
