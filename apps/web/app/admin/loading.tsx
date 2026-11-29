import { HeartLoader } from "@/components/admin/HeartLoader";

export default function AdminLoading() {
  return (
    <div className="flex min-h-[60vh] flex-1 items-center justify-center">
      <HeartLoader />
    </div>
  );
}
