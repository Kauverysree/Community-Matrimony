import { MasterDataManager } from "@/components/admin/masters/MasterDataManager";

export default function LocationsPage() {
  return (
    <MasterDataManager
      title="Locations"
      description="Manage state master data used across profiles."
      itemLabel="State"
      category="state"
    />
  );
}
