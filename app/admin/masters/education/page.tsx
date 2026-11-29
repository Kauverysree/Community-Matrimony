import { MasterDataManager } from "@/components/admin/masters/MasterDataManager";

export default function EducationPage() {
  return (
    <MasterDataManager
      title="Education"
      description="Manage qualification master data used across profiles."
      itemLabel="Qualification"
      category="qualification"
    />
  );
}
