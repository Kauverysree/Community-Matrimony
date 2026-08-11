import type { ReligionSeed, CommunitySeed } from "@/lib/admin/community-master-data";

export interface CommunityBulkRow {
  religion: string;
  community: string;
  subCommunity?: string;
}

const TEMPLATE_COLUMNS = ["Religion", "Community", "Sub-Community"];

export async function downloadCommunityTemplate() {
  // Loaded on demand so the ~1MB xlsx library isn't in this page's initial
  // bundle - only fetched when an admin actually downloads/uploads a sheet.
  const XLSX = await import("xlsx");
  const sheet = XLSX.utils.aoa_to_sheet([
    TEMPLATE_COLUMNS,
    ["Hindu", "Mudaliar", "Sengunthar"],
    ["Muslim", "Sunni", ""],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Communities");
  XLSX.writeFile(workbook, "community-bulk-upload-template.xlsx");
}

function normalizeKey(key: string) {
  return key.toLowerCase().replace(/[\s_-]/g, "");
}

export async function parseCommunityWorkbook(file: File): Promise<CommunityBulkRow[]> {
  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheetName], {
    defval: "",
  });

  const rows: CommunityBulkRow[] = [];
  for (const rawRow of rawRows) {
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(rawRow)) {
      normalized[normalizeKey(key)] = String(value ?? "").trim();
    }

    const religion = normalized["religion"];
    const community = normalized["community"] || normalized["communitycaste"] || normalized["caste"];
    const subCommunity = normalized["subcommunity"] || normalized["subcaste"];

    if (!religion || !community) continue;
    rows.push({ religion, community, subCommunity: subCommunity || undefined });
  }

  return rows;
}

export interface CommunityMergeResult {
  religions: ReligionSeed[];
  addedReligions: number;
  addedCommunities: number;
  addedSubCommunities: number;
  skippedRows: number;
}

export function mergeCommunityRows(base: ReligionSeed[], rows: CommunityBulkRow[]): CommunityMergeResult {
  const religions = base.map((r) => ({
    ...r,
    communities: r.communities.map((c) => ({ ...c, subCommunities: [...c.subCommunities] })),
  }));

  let addedReligions = 0;
  let addedCommunities = 0;
  let addedSubCommunities = 0;
  let skippedRows = 0;

  for (const row of rows) {
    const religionName = row.religion.trim();
    const communityName = row.community.trim();
    if (!religionName || !communityName) {
      skippedRows += 1;
      continue;
    }

    let religion = religions.find((r) => r.name.toLowerCase() === religionName.toLowerCase());
    if (!religion) {
      religion = { id: `religion-${Date.now()}-${religions.length}`, name: religionName, communities: [] };
      religions.push(religion);
      addedReligions += 1;
    }

    let community: CommunitySeed | undefined = religion.communities.find(
      (c) => c.name.toLowerCase() === communityName.toLowerCase(),
    );
    if (!community) {
      community = { id: `community-${Date.now()}-${religion.communities.length}`, name: communityName, subCommunities: [] };
      religion.communities.push(community);
      addedCommunities += 1;
    }

    const subName = row.subCommunity?.trim();
    if (subName && !community.subCommunities.some((s) => s.name.toLowerCase() === subName.toLowerCase())) {
      community.subCommunities.push({ id: `sub-${Date.now()}-${community.subCommunities.length}`, name: subName });
      addedSubCommunities += 1;
    }
  }

  return { religions, addedReligions, addedCommunities, addedSubCommunities, skippedRows };
}
