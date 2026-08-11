import { MOCK_VISITORS } from "@/lib/demo/dashboard-mock";
import { Avatar } from "@/components/ui/avatar";
import { SectionHeading } from "./SectionHeading";

export function VisitorsTimeline() {
  return (
    <section>
      <SectionHeading title="Visitors" subtitle="People who viewed your profile" />
      <div className="relative flex gap-6 overflow-x-auto px-1 pb-2 pt-3">
        <div className="pointer-events-none absolute left-1 right-1 top-[31px] h-px bg-wed-rose/20" />
        {MOCK_VISITORS.map((visitor) => (
          <div key={visitor.id} className="relative flex w-24 shrink-0 flex-col items-center gap-1.5 text-center">
            <Avatar alt={visitor.name} size={48} className="ring-4 ring-white" />
            <p className="w-full truncate text-xs font-medium text-wed-brown">{visitor.name.split(" ")[0]}</p>
            <p className="text-[11px] text-zinc-400">{visitor.timeAgo}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
