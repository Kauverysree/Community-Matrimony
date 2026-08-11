import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ProfileWizard } from "@/components/admin/profiles/wizard/ProfileWizard";

export default function NewBrideProfilePage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Breadcrumb items={[{ label: "Bride Management", href: "/admin/brides" }, { label: "Create Profile" }]} />
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Create Bride Profile</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Fill in each step to publish a new bride profile.</p>
      </div>
      <ProfileWizard gender="bride" />
    </div>
  );
}
