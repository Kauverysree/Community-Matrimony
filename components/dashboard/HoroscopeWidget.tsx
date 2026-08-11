import { HOROSCOPE_MOCK } from "@/lib/demo/dashboard-mock";
import { Card, CardContent } from "@/components/ui/card";
import { CelestialMotif } from "@/components/decor/wedding/CelestialMotif";
import { ComingSoon } from "./ComingSoon";
import { SectionHeading } from "./SectionHeading";

const FACTS: Array<{ label: string; value: string }> = [
  { label: "Lucky Color", value: HOROSCOPE_MOCK.luckyColor },
  { label: "Lucky Number", value: String(HOROSCOPE_MOCK.luckyNumber) },
  { label: "Current Dasa", value: HOROSCOPE_MOCK.currentDasa },
  { label: "Marriage Timing", value: HOROSCOPE_MOCK.marriageTiming },
];

export function HoroscopeWidget() {
  return (
    <section id="horoscope-widget">
      <SectionHeading title="Horoscope" />
      <Card className="relative overflow-hidden border-wed-gold/40 bg-wed-cream">
        <CelestialMotif />
        <CardContent className="relative z-10 flex flex-col gap-4 p-6">
          <p className="text-sm italic text-wed-brown">&ldquo;{HOROSCOPE_MOCK.today}&rdquo;</p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {FACTS.map((fact) => (
              <div key={fact.label} className="rounded-lg border border-wed-gold/30 bg-white/70 p-3">
                <dt className="text-xs uppercase tracking-wide text-wed-mulberry/60">{fact.label}</dt>
                <dd className="mt-0.5 text-sm font-medium text-wed-brown">{fact.value}</dd>
              </div>
            ))}
          </div>

          <p className="text-xs text-wed-brown/80">
            <span className="font-medium text-wed-mulberry">Marriage Prediction:</span> {HOROSCOPE_MOCK.marriagePrediction}
          </p>
          <p className="text-xs text-wed-brown/80">
            <span className="font-medium text-wed-mulberry">Planetary Transit:</span> {HOROSCOPE_MOCK.planetaryTransit}
          </p>

          <ComingSoon triggerClassName="inline-flex h-9 w-fit items-center justify-center rounded-full bg-wed-gold px-4 text-sm font-semibold text-wed-brown hover:bg-wed-gold/90">
            View Full Horoscope
          </ComingSoon>
        </CardContent>
      </Card>
    </section>
  );
}
