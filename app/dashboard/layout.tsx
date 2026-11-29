import { Toaster } from "sonner";

import { AuthGuard } from "@/components/auth/auth-guard";
import { DashboardTopNav } from "@/components/dashboard/DashboardTopNav";
import { DashboardSideNav, MobileBottomNav } from "@/components/dashboard/DashboardSideNav";
import { DashboardFooter } from "@/components/dashboard/DashboardFooter";

/**
 * Member shell: full-width top bar (logo above the sidebar), sidebar on the
 * left from `lg` up (an icon rail until the member opens it), bottom tab bar
 * below `lg`. `member-scope` switches the wed-* palette to the member skin
 * and sets the compact desktop scale (see app/globals.css).
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="wedding-scope member-scope flex min-h-[var(--member-vh)] flex-col">
        <DashboardTopNav />

        <div className="flex min-w-0 flex-1">
          <DashboardSideNav />

          <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
            <main className="mx-auto flex w-full min-w-0 max-w-[1480px] flex-1 flex-col gap-5 px-4 pb-8 pt-4 sm:px-6">
              {children}
            </main>

            <DashboardFooter />
          </div>
        </div>

        <MobileBottomNav />
      </div>
      <Toaster
        richColors
        position="top-right"
        style={
          {
            "--success-bg": "#fdf2f4",
            "--success-border": "#f0c9ce",
            "--success-text": "#8a1c40",
            "--error-bg": "#fdf2f4",
            "--error-border": "#e8a0ab",
            "--error-text": "#791838",
          } as React.CSSProperties
        }
      />
    </AuthGuard>
  );
}
