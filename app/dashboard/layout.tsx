import { AuthGuard } from "@/components/auth/auth-guard";
import { DashboardTopNav } from "@/components/dashboard/DashboardTopNav";
import { DashboardSideNav } from "@/components/dashboard/DashboardSideNav";
import { DashboardFooter } from "@/components/dashboard/DashboardFooter";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="wedding-scope flex min-h-screen bg-white">
        <DashboardSideNav />

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <DashboardTopNav />

          <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-15">
            {children}
          </div>

          <DashboardFooter />
        </div>
      </div>
    </AuthGuard>
  );
}
