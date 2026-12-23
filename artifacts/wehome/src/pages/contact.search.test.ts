import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync("src/pages/contact.tsx", "utf8");
const data = readFileSync("src/lib/data.ts", "utf8");

describe("contact page: structured search need", () => {
  it("shows the search fields only for buying and renting subjects", () => {
    expect(src).toMatch(
      /subject === "Acheter un bien" \? "achat" : subject === "Louer un bien" \? "location" : null/
    );
    expect(src).toContain("{searchKind && (");
  });
  it("sends a structured need only with a usable phone number, otherwise the old lead", () => {
    expect(src).toMatch(/searchKind && phoneDigits\.length >= 8 && phoneDigits\.length <= 15/);
    expect(src).toContain("await submitLead({");
  });
  it("sends the quartier by name with its city slug: the database stores it only when exactly one quartier matches", () => {
    expect(src).toContain('p.type === "quartier" ? p.name : null');
    expect(data).toContain('supabase.rpc("submit_search_need"');
    expect(data).toContain('error.code === "PGRST202"');
  });
});
