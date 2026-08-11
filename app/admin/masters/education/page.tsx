import { MasterDataManager } from "@/components/admin/masters/MasterDataManager";

const SEED = ["B.E CSE", "B.Tech IT", "MBA Finance", "M.Sc Nursing", "MBBS", "B.Com", "CA", "LLB", "M.Tech", "PhD"].map(
  (name, i) => ({ id: `education-${i}`, name, members: 780 - i * 60, enabled: true }),
);

export default function EducationPage() {
  return <MasterDataManager title="Education" description="Manage qualification master data used across profiles." itemLabel="Qualification" seed={SEED} />;
}
