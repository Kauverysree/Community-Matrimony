// Mirrors services/horoscope-service/app/schemas.py::HoroscopeTemplateConfig
// (and its nested Colors/FieldLabels/SectionVisibility models) - keep both
// in sync when adding a new configurable field.

export interface HoroscopeTemplateColors {
  primary: string;
  accent: string;
  border: string;
  panelBg: string;
}

export interface HoroscopeTemplateFieldLabels {
  name: string;
  gender: string;
  dob: string;
  birthTime: string;
  birthPlace: string;
  star: string;
  rasi: string;
  lagnam: string;
  gothram: string;
}

export interface HoroscopeTemplateSectionVisibility {
  showBirthTime: boolean;
  showBirthPlace: boolean;
  showLagnam: boolean;
  showGothram: boolean;
  showHoroscopePdfLink: boolean;
}

export interface HoroscopeTemplateConfig {
  title: string;
  subtitle: string;
  contactLine: string | null;
  logoUrl: string | null;
  colors: HoroscopeTemplateColors;
  fontFamily: string;
  fieldLabels: HoroscopeTemplateFieldLabels;
  sectionVisibility: HoroscopeTemplateSectionVisibility;
  footerText: string | null;
}

export interface HoroscopeTemplate {
  id: string;
  template_code: string;
  label: string;
  config: HoroscopeTemplateConfig;
  is_default: boolean;
  is_active: boolean;
  updated_at: string;
}

// Data a HoroscopeCard renders - a bride/groom's own subset of ApiProfile
// (see lib/api/profiles.ts), or the admin editor's hardcoded sample dataset.
export interface HoroscopeCardData {
  name: string;
  gender: "bride" | "groom";
  dateOfBirth: string | null;
  birthTime: string | null;
  birthPlace: string | null;
  rasi: string | null;
  nakshatra: string | null;
  lagnam: string | null;
  gothram: string | null;
  profileCode: string | null;
  horoscopePdfUrl: string | null;
  photoUrl: string | null;
}
