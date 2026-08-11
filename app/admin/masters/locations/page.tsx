import { MasterDataManager } from "@/components/admin/masters/MasterDataManager";

const SEED = ["Tamil Nadu", "Karnataka", "Kerala", "Andhra Pradesh", "Telangana", "Maharashtra"].map((name, i) => ({
  id: `location-${i}`,
  name,
  members: 1400 - i * 160,
  enabled: true,
}));

export default function LocationsPage() {
  return <MasterDataManager title="Locations" description="Manage state/district master data used across profiles." itemLabel="Location" seed={SEED} />;
}
