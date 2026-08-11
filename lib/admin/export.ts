import type { Profile } from "@/lib/admin/dummy-data";

const COLUMNS: { key: keyof Profile; label: string }[] = [
  { key: "profileId", label: "Profile ID" },
  { key: "name", label: "Name" },
  { key: "age", label: "Age" },
  { key: "community", label: "Community" },
  { key: "city", label: "City" },
  { key: "education", label: "Education" },
  { key: "occupation", label: "Occupation" },
  { key: "subscription", label: "Subscription" },
  { key: "verification", label: "Verification" },
  { key: "status", label: "Status" },
];

function downloadBlob(content: string, mime: string, filename: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportProfilesToCsv(profiles: Profile[], filename: string) {
  const header = COLUMNS.map((c) => c.label).join(",");
  const rows = profiles.map((p) => COLUMNS.map((c) => `"${String(p[c.key]).replace(/"/g, '""')}"`).join(","));
  downloadBlob([header, ...rows].join("\n"), "text/csv;charset=utf-8;", filename);
}

export function exportProfilesToExcel(profiles: Profile[], filename: string) {
  const header = COLUMNS.map((c) => `<th>${c.label}</th>`).join("");
  const rows = profiles
    .map((p) => `<tr>${COLUMNS.map((c) => `<td>${String(p[c.key])}</td>`).join("")}</tr>`)
    .join("");
  const html = `<table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>`;
  downloadBlob(html, "application/vnd.ms-excel", filename);
}
