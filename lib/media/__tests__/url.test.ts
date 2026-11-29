import { describe, expect, it } from "vitest";

import { isGatewayUrl, mediaSrcSet, mediaVariant } from "@/lib/media/url";

const TOKEN = "eyJyIjoibWVkaWE6Ly9pbWFnZS9tZWRpYS9icmlkZS9hYmMiLCJlIjoxNzkwNzE1NjAwfQ.2c62ffd7615fd21a4215ebacf9256bbc";
const MD = `http://localhost:8001/api/v1/media/v/${TOKEN}/md`;

describe("media gateway URLs", () => {
  it("recognises gateway URLs", () => {
    expect(isGatewayUrl(MD)).toBe(true);
    expect(isGatewayUrl(`${MD}?v=2026`)).toBe(true);
    expect(isGatewayUrl("http://localhost:8001/uploads/selfies/a.jpg")).toBe(false);
    expect(isGatewayUrl("data:image/png;base64,AAAA")).toBe(false);
    expect(isGatewayUrl(null)).toBe(false);
  });

  it("swaps the size segment and keeps the query string", () => {
    expect(mediaVariant(MD, "lg")).toBe(MD.replace(/\/md$/, "/lg"));
    expect(mediaVariant(MD, "sm")).toBe(MD.replace(/\/md$/, "/sm"));
    expect(mediaVariant(`${MD}?v=1`, "lg")).toBe(`${MD.replace(/\/md$/, "/lg")}?v=1`);
  });

  it("leaves legacy, file and empty URLs alone", () => {
    const legacy = "http://localhost:8001/uploads/profile-photos/x.png";
    expect(mediaVariant(legacy, "lg")).toBe(legacy);
    const pdf = `http://localhost:8001/api/v1/media/v/${TOKEN}/file`;
    expect(mediaVariant(pdf, "lg")).toBe(pdf);
    expect(mediaVariant(null, "lg")).toBeNull();
  });

  it("builds a srcSet only for gateway URLs", () => {
    const srcSet = mediaSrcSet(MD)!;
    expect(srcSet).toContain("/sm 320w");
    expect(srcSet).toContain("/md 1080w");
    expect(srcSet).toContain("/lg 2560w");
    expect(mediaSrcSet("http://x/uploads/a.jpg")).toBeUndefined();
  });
});
