import { horoscopeApiClient } from "@/lib/api/client";
import type { HoroscopeTemplate, HoroscopeTemplateConfig } from "@/components/horoscope/HoroscopeTemplateConfig";

// Any authenticated user - bride/groom's Preview Horoscope page and the
// admin editor's initial load both read the same active template. See
// services/horoscope-service/app/api.py::get_active_horoscope_template.
export async function getHoroscopeTemplate(): Promise<HoroscopeTemplate> {
  const { data } = await horoscopeApiClient.get<HoroscopeTemplate>("/horoscope/template");
  return data;
}

// Admin/Super Admin only (require_permission("horoscope:manage") - server
// enforces this even though the page itself is already AdminGuard-gated).
export async function updateHoroscopeTemplate(config: HoroscopeTemplateConfig): Promise<HoroscopeTemplate> {
  const { data } = await horoscopeApiClient.put<HoroscopeTemplate>("/admin/horoscope/template", { config });
  return data;
}

export async function resetHoroscopeTemplate(): Promise<HoroscopeTemplate> {
  const { data } = await horoscopeApiClient.post<HoroscopeTemplate>("/admin/horoscope/template/reset");
  return data;
}

// Base64 data-URL upload (same contract as auth-service's selfie/profile
// photo endpoints) - returns the uploaded logo's URL; the caller still needs
// to PUT it into config.logoUrl via updateHoroscopeTemplate to apply it.
export async function uploadHoroscopeTemplateLogo(imageBase64: string): Promise<string> {
  const { data } = await horoscopeApiClient.post<{ logo_url: string }>("/admin/horoscope/template/logo", {
    image_base64: imageBase64,
  });
  return data.logo_url;
}
