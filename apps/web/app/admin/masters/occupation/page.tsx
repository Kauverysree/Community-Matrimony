import { MasterDataManager } from "@/components/admin/masters/MasterDataManager";

export default function OccupationPage() {
  return (
    <MasterDataManager
      title="Occupation"
      description="Manage occupation master data used across profiles."
      itemLabel="Occupation"
      category="occupation"
    />
  );
}
