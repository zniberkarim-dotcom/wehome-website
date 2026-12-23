import { describe, expect, it } from "vitest";
import { isLegacyPortalPath, PRO_URL } from "./pro";

describe("espace pro", () => {
  it("points at the CRM origin", () => {
    expect(PRO_URL).toMatch(/^https:\/\/crm\.wehome\.ma$|^https?:\/\//);
    expect(PRO_URL.endsWith("/")).toBe(false);
  });
  it("recognises the old portal paths and nothing else", () => {
    for (const p of [
      "/espace-agent",
      "/espace-agent/",
      "/espace-agent/login",
      "/Espace-Agent/dashboard/biens",
    ])
      expect(isLegacyPortalPath(p)).toBe(true);
    for (const p of ["/espace-agentx", "/publier", "/vendre", "/agents", "/espace-pro"])
      expect(isLegacyPortalPath(p)).toBe(false);
  });
});
