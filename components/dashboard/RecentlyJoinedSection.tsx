import { Sparkles } from "lucide-react";

import { MOCK_MATCHES } from "@/lib/demo/dashboard-mock";
import { Avatar } from "@/components/ui/avatar";
import { ComingSoon } from "./ComingSoon";
import { SectionHeading } from "./SectionHeading";

export function RecentlyJoinedSection() {
  const recent = MOCK_MATCHES.filter((m) => m.recentlyJoined);

  return (
    <section>
      <SectionHeading title="Recently Joined" subtitle="Latest verified members on the platform" />
      <div className="flex flex-wrap gap-2">
        {recent.map((profile) => (
          <ComingSoon
            key={profile.id}
            triggerClassName="flex items-center gap-2 rounded-full border border-wed-rose/20 bg-white py-1.5 pl-1.5 pr-4 hover:border-wed-flamingo/40"
          >
            <Avatar alt={profile.name} size={32} />
            <span className="text-left">
              <span className="block text-xs font-medium text-wed-mulberry">{profile.name}</span>
              <span className="block text-[11px] text-zinc-400">{profile.location}</span>
            </span>
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-wed-gold" />
          </ComingSoon>
        ))}
      </div>
    </section>
  );
}
