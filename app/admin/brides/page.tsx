import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ProfileManagementView } from "@/components/admin/profiles/ProfileManagementView";
import { BRIDE_PROFILES } from "@/lib/admin/dummy-data";

export default function BrideManagementPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Breadcrumb items={[{ label: "Bride Management" }]} />
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Bride Management</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Manage, verify, and moderate all bride profiles on the platform.
        </p>
      </div>
      <ProfileManagementView gender="bride" profiles={BRIDE_PROFILES} />
    </div>
  );
}
