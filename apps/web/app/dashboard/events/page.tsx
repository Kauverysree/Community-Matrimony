import { Calendar } from "lucide-react";

import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ModuleHeader } from "@/components/dashboard/shared/ModuleHeader";

/**
 * Community events. There is no events service yet, so this page says so
 * plainly instead of listing sample events.
 */
export default function EventsPage() {
  return (
    <>
      <ModuleHeader icon={Calendar} title="Events" description="Community meet-ups, matrimony melas and family gatherings." />
      <EmptyState
        icon={Calendar}
        title="Events are coming soon"
        description="Community events will be listed here once they are published by your community office."
        action={{ label: "Back to Home", href: "/dashboard" }}
      />
    </>
  );
}
