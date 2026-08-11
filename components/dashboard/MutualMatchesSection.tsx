import { Heart } from "lucide-react";

import { MOCK_MATCHES } from "@/lib/demo/dashboard-mock";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ComingSoon } from "./ComingSoon";
import { SectionHeading } from "./SectionHeading";

export function MutualMatchesSection() {
  const mutual = MOCK_MATCHES.filter((m) => m.mutualInterest);

  return (
    <section>
      <SectionHeading title="Mutual Matches" subtitle="You both expressed interest in each other" />
      {mutual.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-zinc-500">
            No mutual matches yet — express interest to see them here.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {mutual.map((profile) => {
            const horoscope = 60 + (profile.compatibility % 30);
            const family = 55 + (profile.compatibility % 35);
            const scores: Array<[string, number]> = [
              ["Horoscope", horoscope],
              ["Family", family],
              ["AI Match", profile.compatibility],
            ];
            return (
              <Card key={profile.id}>
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <div className="flex shrink-0 items-center gap-3 sm:w-52">
                    <Avatar alt={profile.name} size={44} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 truncate text-sm font-semibold text-wed-mulberry">
                        <Heart className="h-3.5 w-3.5 shrink-0 fill-wed-flamingo text-wed-flamingo" />
                        <span className="truncate">{profile.name}</span>
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        {profile.age} yrs • {profile.location}
                      </p>
                    </div>
                  </div>

                  <div className="grid flex-1 grid-cols-3 gap-4">
                    {scores.map(([label, value]) => (
                      <div key={label}>
                        <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-500">
                          <span>{label}</span>
                          <span className="font-medium text-wed-mulberry">{value}%</span>
                        </div>
                        <Progress value={value} />
                      </div>
                    ))}
                  </div>

                  <ComingSoon
                    align="right"
                    triggerClassName="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-wed-flamingo px-5 text-xs font-semibold text-white hover:bg-wed-raspberry"
                  >
                    View Profile
                  </ComingSoon>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
