import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ProfileManagementView } from "@/components/admin/profiles/ProfileManagementView";
import { GROOM_PROFILES } from "@/lib/admin/dummy-data";

export default function GroomManagementPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Breadcrumb items={[{ label: "Groom Management" }]} />
        <h1 className="heading-section">Groom Management</h1>
        <p className="text-muted">
          Manage, verify, and moderate all groom profiles on the platform.
        </p>
      </div>
      <ProfileManagementView gender="groom" profiles={GROOM_PROFILES} />
    </div>
  );
}
