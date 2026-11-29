import { Toaster } from "sonner";

import { AdminGuard } from "@/components/auth/admin-guard";
import { ThemeProvider } from "@/components/theme-provider";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminMobileSidebar } from "@/components/layout/AdminMobileSidebar";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { AdminFooter } from "@/components/layout/AdminFooter";
import { LeafCorner } from "@/components/decor/wedding/LeafCorner";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGuard>
      <ThemeProvider defaultTheme="light" storageKey="cm_admin_theme">
        {/* `isolate` gives the fixed leaf its own stacking context so `-z-10`
            tucks it behind the cards but in front of the page background. */}
        <div className="admin-scope relative isolate flex min-h-screen bg-admin-bg text-zinc-900 dark:text-zinc-100">
          <LeafCorner position="br" className="fixed -z-10 opacity-80" />
          <AdminSidebar />
          <AdminMobileSidebar />
          <div className="flex min-h-screen flex-1 flex-col">
            <AdminHeader />
            <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
            <AdminFooter />
          </div>
        </div>
        <Toaster
          richColors
          position="top-right"
          style={
            {
              // sonner's built-in richColors palette is red/green/amber; override
              // those CSS vars (see node_modules/sonner/dist/styles.css) with the
              // admin white+pink palette so error/success/warning toasts stay on
              // theme. Inline style has the highest specificity on this element,
              // so it wins over sonner's own light/dark class-based definitions.
              "--success-bg": "#fdf2f4",
              "--success-border": "#f0c9ce",
              "--success-text": "#a85862",
              "--warning-bg": "#fbe8e8",
              "--warning-border": "#f0c9ce",
              "--warning-text": "#a85862",
              "--error-bg": "#fdf2f4",
              "--error-border": "#e8a0ab",
              "--error-text": "#8a2f3d",
            } as React.CSSProperties
          }
        />
      </ThemeProvider>
    </AdminGuard>
  );
}
