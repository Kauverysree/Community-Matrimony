import { MasterDataManager } from "@/components/admin/masters/MasterDataManager";

const SEED = [
  "Software Engineer", "Doctor", "Chartered Accountant", "Bank Manager", "Government Officer",
  "Business Owner", "Professor", "Lawyer", "Architect", "Data Scientist",
].map((name, i) => ({ id: `occupation-${i}`, name, members: 690 - i * 45, enabled: true }));

export default function OccupationPage() {
  return <MasterDataManager title="Occupation" description="Manage occupation master data used across profiles." itemLabel="Occupation" seed={SEED} />;
}
