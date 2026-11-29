import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CelestialBackdrop } from "@/components/decor/CelestialBackdrop";
import { HoroscopeGenerator } from "@/components/admin/horoscope/HoroscopeGenerator";

export default function HoroscopeGeneratorPage() {
  return (
    <div className="relative -m-4 flex flex-col gap-6 overflow-hidden p-4 sm:-m-6 sm:p-6 lg:-m-8 lg:p-8 print:m-0 print:gap-0 print:overflow-visible print:p-0">
      <CelestialBackdrop />

      <div className="no-print relative z-10 flex flex-col items-center gap-2 py-4 text-center">
        <Breadcrumb items={[{ label: "Horoscope Generator" }]} />
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold text-[#6b2f38] sm:text-4xl">
          Discover What the{" "}
          <span className="font-[family-name:var(--font-script)] text-4xl font-bold text-[#c2707a] sm:text-5xl">
            Stars
          </span>{" "}
          Reveal
        </h1>
        <p className="max-w-lg text-sm text-[#a8767d]">
          Enter the birth chart planets on the Rasi and Navamsa boxes below, then preview and print or save the
          horoscope as a PDF.
        </p>
      </div>

      <div className="relative z-10">
        <HoroscopeGenerator />
      </div>
    </div>
  );
}
