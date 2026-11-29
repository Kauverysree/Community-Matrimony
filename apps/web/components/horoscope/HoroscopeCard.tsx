"use client";

import { Heart, Printer } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TraditionalFrame } from "@/components/admin/horoscope/TraditionalFrame";
import type { HoroscopeCardData, HoroscopeTemplateConfig } from "@/components/horoscope/HoroscopeTemplateConfig";

interface HoroscopeCardProps {
  config: HoroscopeTemplateConfig;
  data: HoroscopeCardData;
  /** Omit to hide the "Print / Save as PDF" button entirely (e.g. the admin
   * editor's sample preview doesn't need it). */
  onPrint?: () => void;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="font-semibold">{label}:</span> {value || "-"}
    </p>
  );
}

/**
 * Config-driven horoscope preview renderer - the dynamic counterpart to
 * /admin/horoscope-generator's hardcoded printable card. Shared by the
 * bride/groom Preview Horoscope page and the admin template editor's live
 * preview; HoroscopeGenerator.tsx itself is untouched and remains its own
 * standalone manual chart-entry tool.
 */
export function HoroscopeCard({ config, data, onPrint }: HoroscopeCardProps) {
  const { colors, sectionVisibility, fieldLabels } = config;
  const genderLabel = data.gender === "bride" ? "Female" : "Male";

  return (
    <div id="print-area">
      <TraditionalFrame borderColor={colors.border} accentColor={colors.accent}>
        <Card
          className="rounded-3xl shadow-lg print:rounded-none print:border-0 print:shadow-none"
          style={{ borderColor: "#f0c9ce", backgroundColor: "#fffbfc" }}
        >
          <CardContent className="print:p-0">
            <p className="mb-2 text-center text-sm tracking-[0.3em] print:mb-1.5" style={{ color: colors.border }}>
              ❖ ॐ ❖
            </p>
            <div
              className="mb-4 flex items-center justify-between gap-3 border-b-2 border-double pb-3 print:mb-3 print:pb-2"
              style={{ borderColor: colors.border }}
            >
              <div className="flex items-center gap-2.5">
                {config.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={config.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                ) : (
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={{ backgroundColor: colors.accent }}
                  >
                    <Heart className="h-4 w-4 fill-white text-white" />
                  </span>
                )}
                <div>
                  <p
                    className="font-[family-name:var(--font-display)] text-lg font-bold leading-tight"
                    style={{ color: colors.primary }}
                  >
                    {config.title}
                  </p>
                  {config.contactLine && (
                    <p className="text-[11px] leading-tight" style={{ color: `${colors.border}cc` }}>
                      {config.contactLine}
                    </p>
                  )}
                </div>
              </div>
              {onPrint && (
                <Button
                  size="sm"
                  onClick={onPrint}
                  className="no-print shrink-0 text-white"
                  style={{ backgroundColor: colors.accent }}
                >
                  <Printer className="h-4 w-4" />
                  Print / Save as PDF
                </Button>
              )}
            </div>

            <p
              className="mb-3 text-center font-[family-name:var(--font-display)] text-base font-semibold print:mb-2"
              style={{ color: colors.primary }}
            >
              {config.subtitle}
            </p>

            <div
              className="mb-6 flex flex-col gap-4 rounded-2xl border p-4 print:mb-3 print:gap-2 print:p-3 sm:flex-row"
              style={{ borderColor: "#f0c9ce", backgroundColor: colors.panelBg, color: colors.primary }}
            >
              <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2 font-[family-name:var(--font-display)] text-sm sm:grid-cols-3 print:gap-y-1 print:text-xs">
                {data.profileCode && <Field label="Profile ID" value={data.profileCode} />}
                <Field label={fieldLabels.name} value={data.name} />
                <Field label={fieldLabels.gender} value={genderLabel} />
                <Field label={fieldLabels.dob} value={data.dateOfBirth ?? ""} />
                {sectionVisibility.showBirthTime && <Field label={fieldLabels.birthTime} value={data.birthTime ?? ""} />}
                {sectionVisibility.showBirthPlace && <Field label={fieldLabels.birthPlace} value={data.birthPlace ?? ""} />}
                <Field label={fieldLabels.star} value={data.nakshatra ?? ""} />
                <Field label={fieldLabels.rasi} value={data.rasi ?? ""} />
                {sectionVisibility.showLagnam && <Field label={fieldLabels.lagnam} value={data.lagnam ?? ""} />}
                {sectionVisibility.showGothram && <Field label={fieldLabels.gothram} value={data.gothram ?? ""} />}
              </div>
              <div className="mx-auto shrink-0 sm:mx-0">
                {data.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.photoUrl}
                    alt={data.name}
                    className="h-28 w-24 rounded-lg border-2 object-cover print:h-24 print:w-20"
                    style={{ borderColor: colors.border }}
                  />
                ) : (
                  <div
                    className="flex h-28 w-24 items-center justify-center rounded-lg border-2 border-dashed text-[11px] print:h-24 print:w-20"
                    style={{ borderColor: colors.border, color: `${colors.border}cc` }}
                  >
                    No Photo
                  </div>
                )}
              </div>
            </div>

            {sectionVisibility.showHoroscopePdfLink && data.horoscopePdfUrl && (
              <p className="no-print mb-2 text-center text-sm">
                <a
                  href={data.horoscopePdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                  style={{ color: colors.accent }}
                >
                  View uploaded horoscope document
                </a>
              </p>
            )}

            {config.footerText && (
              <p className="mt-4 text-center text-xs print:mt-2" style={{ color: `${colors.border}cc` }}>
                {config.footerText}
              </p>
            )}
          </CardContent>
        </Card>
      </TraditionalFrame>
    </div>
  );
}
