"use client";

import * as React from "react";
import { Printer, Sun, Moon, Heart } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FormField } from "@/components/admin/profiles/wizard/FormField";
import { createEmptyChart, HoroscopeChartBox, type ChartData, type ZodiacSign } from "@/components/admin/horoscope/HoroscopeChartBox";
import {
  createEmptyPositions,
  PlanetaryPositionsTable,
  type Graha,
  type PlanetPosition,
  type PlanetPositions,
} from "@/components/admin/horoscope/PlanetaryPositionsTable";
import { NakshatraPadaInfo } from "@/components/admin/horoscope/NakshatraPadaInfo";
import { TraditionalFrame } from "@/components/admin/horoscope/TraditionalFrame";

interface BirthDetails {
  name: string;
  gender: string;
  dob: string;
  timeOfBirth: string;
  dayOfBirth: string;
  placeOfBirth: string;
  star: string;
  nakshatraPada: string;
  rasi: string;
  lagna: string;
  gana: string;
  nadi: string;
  yoni: string;
  dasaBalance: string;
}

const EMPTY_DETAILS: BirthDetails = {
  name: "",
  gender: "",
  dob: "",
  timeOfBirth: "",
  dayOfBirth: "",
  placeOfBirth: "",
  star: "",
  nakshatraPada: "",
  rasi: "",
  lagna: "",
  gana: "",
  nadi: "",
  yoni: "",
  dasaBalance: "",
};

export function HoroscopeGenerator() {
  const [details, setDetails] = React.useState<BirthDetails>(EMPTY_DETAILS);
  const [rasiChart, setRasiChart] = React.useState<ChartData>(createEmptyChart);
  const [navamsaChart, setNavamsaChart] = React.useState<ChartData>(createEmptyChart);
  const [positions, setPositions] = React.useState<PlanetPositions>(createEmptyPositions);

  const updateDetail = (key: keyof BirthDetails, value: string) => {
    setDetails((prev) => ({ ...prev, [key]: value }));
  };

  const updateRasi = (sign: ZodiacSign, planets: string) => {
    setRasiChart((prev) => ({ ...prev, [sign]: planets }));
  };

  const updateNavamsa = (sign: ZodiacSign, planets: string) => {
    setNavamsaChart((prev) => ({ ...prev, [sign]: planets }));
  };

  const updatePosition = (graha: Graha, field: keyof PlanetPosition, value: string | boolean) => {
    setPositions((prev) => ({ ...prev, [graha]: { ...prev[graha], [field]: value } }));
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 print:gap-0">
      <Card className="no-print rounded-3xl border-[#f0c9ce] bg-[#fffbfc]/90 shadow-md backdrop-blur">
        <CardHeader>
          <CardTitle className="font-[family-name:var(--font-display)] text-lg text-[#6b2f38]">
            Birth Details
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Name">
            <Input value={details.name} onChange={(e) => updateDetail("name", e.target.value)} placeholder="Enter name" />
          </FormField>
          <FormField label="Gender">
            <Select value={details.gender} onChange={(e) => updateDetail("gender", e.target.value)}>
              <option value="">Select</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </Select>
          </FormField>
          <FormField label="Date of Birth">
            <Input type="date" value={details.dob} onChange={(e) => updateDetail("dob", e.target.value)} />
          </FormField>
          <FormField label="Time of Birth">
            <Input type="time" value={details.timeOfBirth} onChange={(e) => updateDetail("timeOfBirth", e.target.value)} />
          </FormField>
          <FormField label="Day of Birth">
            <Input value={details.dayOfBirth} onChange={(e) => updateDetail("dayOfBirth", e.target.value)} placeholder="e.g. Friday" />
          </FormField>
          <FormField label="Place of Birth">
            <Input
              value={details.placeOfBirth}
              onChange={(e) => updateDetail("placeOfBirth", e.target.value)}
              placeholder="City, State"
            />
          </FormField>
          <FormField label="Star (Nakshatra)">
            <Input value={details.star} onChange={(e) => updateDetail("star", e.target.value)} placeholder="e.g. Rohini" />
          </FormField>
          <FormField label="Nakshatra Pada">
            <Input value={details.nakshatraPada} onChange={(e) => updateDetail("nakshatraPada", e.target.value)} placeholder="1-4" />
          </FormField>
          <FormField label="Rasi (Moon Sign)">
            <Input value={details.rasi} onChange={(e) => updateDetail("rasi", e.target.value)} placeholder="e.g. Simha" />
          </FormField>
          <FormField label="Lagna (Ascendant)">
            <Input value={details.lagna} onChange={(e) => updateDetail("lagna", e.target.value)} placeholder="e.g. Simha" />
          </FormField>
          <FormField label="Gana">
            <Input value={details.gana} onChange={(e) => updateDetail("gana", e.target.value)} placeholder="Deva / Manushya / Rakshasa" />
          </FormField>
          <FormField label="Nadi">
            <Input value={details.nadi} onChange={(e) => updateDetail("nadi", e.target.value)} placeholder="Aadi / Madhya / Antya" />
          </FormField>
          <FormField label="Yoni">
            <Input value={details.yoni} onChange={(e) => updateDetail("yoni", e.target.value)} placeholder="e.g. Ashwa" />
          </FormField>
          <FormField label="Vimshottari Dasa Balance" className="sm:col-span-2 lg:col-span-3">
            <Input
              value={details.dasaBalance}
              onChange={(e) => updateDetail("dasaBalance", e.target.value)}
              placeholder="e.g. Venus Dasa - 5 Years, 3 Months, 12 Days"
            />
          </FormField>
        </CardContent>
      </Card>

      <div id="print-area">
        <TraditionalFrame>
        <Card className="rounded-3xl border-[#f0c9ce] bg-[#fffbfc] shadow-lg print:rounded-none print:border-0 print:shadow-none">
          <CardContent className="print:p-0">
            <p className="mb-2 text-center text-sm tracking-[0.3em] text-[#a85862] print:mb-1.5">
              ❖ ॐ ❖
            </p>
            <div className="mb-4 flex items-center justify-between gap-3 border-b-2 border-double border-[#a85862] pb-3 print:mb-3 print:pb-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#c2707a]">
                  <Heart className="h-4 w-4 fill-white text-white" />
                </span>
                <div>
                  <p className="font-[family-name:var(--font-display)] text-lg font-bold leading-tight text-[#6b2f38]">
                    Community Matrimony
                  </p>
                  <p className="text-[11px] leading-tight text-[#a8767d]">
                    Chennai, Tamil Nadu, India · +91 90000 00000 · support@communitymatrimony.com
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={handlePrint}
                className="no-print shrink-0 bg-[#c2707a] text-white hover:bg-[#a85862]"
              >
                <Printer className="h-4 w-4" />
                Print / Save as PDF
              </Button>
            </div>

            <p className="mb-3 text-center font-[family-name:var(--font-display)] text-base font-semibold text-[#6b2f38] print:mb-2">
              Horoscope Chart
            </p>

            <div className="mb-6 grid grid-cols-2 gap-x-6 gap-y-2 rounded-2xl border border-[#f0c9ce] bg-[#fdf2f4]/70 p-4 font-[family-name:var(--font-display)] text-sm text-[#6b2f38] sm:grid-cols-4 print:mb-3 print:gap-y-1 print:p-3 print:text-xs">
              <p>
                <span className="font-semibold">Name:</span> {details.name || "-"}
              </p>
              <p>
                <span className="font-semibold">Gender:</span> {details.gender || "-"}
              </p>
              <p>
                <span className="font-semibold">Date of Birth:</span> {details.dob || "-"}
              </p>
              <p>
                <span className="font-semibold">Time of Birth:</span> {details.timeOfBirth || "-"}
              </p>
              <p>
                <span className="font-semibold">Day:</span> {details.dayOfBirth || "-"}
              </p>
              <p>
                <span className="font-semibold">Place:</span> {details.placeOfBirth || "-"}
              </p>
              <p>
                <span className="font-semibold">Star / Pada:</span> {details.star || "-"}
                {details.nakshatraPada ? ` / ${details.nakshatraPada}` : ""}
              </p>
              <p>
                <span className="font-semibold">Rasi:</span> {details.rasi || "-"}
              </p>
              <p>
                <span className="font-semibold">Lagna:</span> {details.lagna || "-"}
              </p>
              <p>
                <span className="font-semibold">Gana:</span> {details.gana || "-"}
              </p>
              <p>
                <span className="font-semibold">Nadi:</span> {details.nadi || "-"}
              </p>
              <p>
                <span className="font-semibold">Yoni:</span> {details.yoni || "-"}
              </p>
              <p className="col-span-2 sm:col-span-4">
                <span className="font-semibold">Vimshottari Dasa Balance:</span> {details.dasaBalance || "-"}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 print:gap-4">
              <div>
                <div className="mb-3 flex items-center justify-center gap-2 print:mb-1">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#a85862]/15 text-[#a85862]">
                    <Sun className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <p className="font-[family-name:var(--font-display)] text-base font-semibold text-[#6b2f38]">
                    Rasi Chart
                  </p>
                </div>
                <HoroscopeChartBox title="RASI" value={rasiChart} onChange={updateRasi} />
              </div>
              <div>
                <div className="mb-3 flex items-center justify-center gap-2 print:mb-1">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c2707a]/15 text-[#c2707a]">
                    <Moon className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                  <p className="font-[family-name:var(--font-display)] text-base font-semibold text-[#6b2f38]">
                    Navamsa Chart
                  </p>
                </div>
                <HoroscopeChartBox title="NAVAMSA" value={navamsaChart} onChange={updateNavamsa} />
              </div>
            </div>

            <div className="mt-8 print:mt-3">
              <p className="mb-3 text-center font-[family-name:var(--font-display)] text-base font-semibold text-[#6b2f38] print:mb-1.5 print:text-sm">
                Planetary Positions (Graha Sphuta)
              </p>
              <PlanetaryPositionsTable value={positions} onChange={updatePosition} />
            </div>
          </CardContent>
        </Card>
        </TraditionalFrame>
      </div>

      <NakshatraPadaInfo />
    </div>
  );
}
