import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fr from "../locales/fr.json";
import { mapApiProperty } from "./data";
import { landFactRows } from "../components/biens/LandFactsTable";
import type { ApiProperty } from "./wehome-api";

const api = (o: Partial<ApiProperty> = {}): ApiProperty => ({
  id: "u1", reference: "WEH-CASA-VENTE-TER-0040", type: "Terrain", transaction: "Vente", city: "Casablanca", neighborhood: "Bouskoura",
  price: 2_500_000, priceKind: "sale", surface: null, surfaceConstruite: null, surfaceTerrain: 500, furnished: "unknown", rooms: null,
  chambres: null, salons: null, sallesDeBains: null, orientation: null, etage: null, etageTotal: null, title: null, description: null,
  photos: ["https://x/y.jpg"], features: [], status: "Disponible", isPepite: false, latitude: null, longitude: null, createdAt: null, agent: null,
  land: { use: "villa", legalStatus: "titre", maxFloors: 4, cos: 2.5, ces: 0.6, frontageM: 20, facades: 2, roadWidthM: 12, water: true, electricity: true, sewer: null, avna: null },
  ...o,
});

// The French words of the site, read the way i18next would, to check what a visitor sees.
const flat = (o: unknown, p = "", out: Record<string, string> = {}): Record<string, string> => {
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    const key = p ? `${p}.${k}` : k;
    if (v && typeof v === "object") flat(v, key, out);
    else out[key] = String(v);
  }
  return out;
};
const F = flat(fr);
const t = (k: string, o?: Record<string, unknown>) => (F[k] ?? k).replace(/\{\{(\w+)\}\}/g, (_, n) => String(o?.[n] ?? ""));

describe("a plot from the API", () => {
  it("reads the land surface, keeps the land facts and shows no rooms", () => {
    const p = mapApiProperty(api({ chambres: 3, sallesDeBains: 2 }), 0);
    expect(p.surface).toBe(500);
    expect(p.land?.use).toBe("villa");
    expect(p.price).toBe(2_500_000);
  });
  it("does not invent land facts for a villa", () => {
    const p = mapApiProperty(api({ type: "Villa", land: null, surfaceConstruite: 220, surface: 220, surfaceTerrain: 600 }), 0);
    expect(p.land).toBeUndefined();
    expect(p.surface).toBe(220);
  });
  it("still works when the CRM does not serve land yet", () => {
    const { land: _l, ...without } = api();
    const p = mapApiProperty(without as ApiProperty, 0);
    expect(p.land).toBeUndefined();
    expect(p.surface).toBe(500);
  });
});

describe("the facts table of a plot", () => {
  const rows = (o: Partial<ApiProperty> = {}) => Object.fromEntries(landFactRows(mapApiProperty(api(o), 0), t).map((r) => [r.label, r.value]));
  it("gives use, legal status, surface, total price, price per m², height and networks, in plain words", () => {
    const r = rows();
    expect(r["Usage"]).toBe("Villa");
    expect(r["Statut juridique"]).toBe("Titré");
    expect(r["Surface"]).toMatch(/^500\s?m²$/);
    expect(r["Prix total"]).toMatch(/2.?500.?000/);
    expect(r["Prix au m²"]).toMatch(/5.?000 MAD\/m²/);
    expect(r["Hauteur autorisée"]).toBe("R+4");
    expect(r["Eau"]).toBe("Oui");
  });
  it("leaves out what is not known instead of writing 0 or No", () => {
    const r = rows();
    expect(Object.keys(r)).not.toContain("Assainissement");
    expect(Object.keys(r)).not.toContain("AVNA obtenue (autorisation de non-agricole)");
  });
  it("shows hectares next to m² for a large plot, and AVNA only for farmland", () => {
    const r = rows({ surfaceTerrain: 25_000, land: { ...api().land!, use: "agricole", avna: true } });
    expect(r["Surface"]).toMatch(/25.?000\s?m² \(2,5 ha\)/);
    expect(r["AVNA obtenue (autorisation de non-agricole)"]).toBe("Oui");
    const v = rows({ land: { ...api().land!, avna: true } });
    expect(Object.keys(v)).not.toContain("AVNA obtenue (autorisation de non-agricole)");
  });
  it("never shows a title number or a document: there is none in what the API serves", () => {
    const all = JSON.stringify(landFactRows(mapApiProperty(api(), 0), t));
    expect(all).not.toMatch(/titre foncier|title_number|certificat|cadastral/i);
  });
});

describe("the land page is wired everywhere a public page must be", () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  it("vercel.json sends /terrains to the app, and to the server page for crawlers", () => {
    const v = read("../../vercel.json");
    const lists = v.match(/\/:first\(([^)]*)\)/g) ?? [];
    expect(lists.length).toBeGreaterThanOrEqual(3);
    for (const l of lists.filter((x) => x.includes("biens"))) expect(l, l).toMatch(/\bterrains\b/);
  });
  it("is in the menu (when a plot is online) and the routes", () => {
    expect(read("../lib/navLinks.ts")).toMatch(/href: "\/terrains"/);
    expect(read("../components/layout/SiteMenu.tsx")).toMatch(/buildMenuLinks\(t, \{ hasLand/);
    expect(read("../App.tsx")).toMatch(/path="\/terrains"/);
  });
});

import { buildMenuLinks } from "./navLinks";

describe("the menu and the empty land page", () => {
  const nav = (hasLand: boolean) => {
    const m = buildMenuLinks((k) => k, { hasLand });
    return [...m.main, ...m.small].map((l) => l.href);
  };
  it("shows the Terrains link only when at least one plot is online", () => {
    expect(nav(true)).toContain("/terrains");
    expect(nav(false)).not.toContain("/terrains");
    expect(nav(false)).toEqual(["/acheter", "/louer", "/publier", "/estimer", "/favoris", "/financement", "/bureaux", "/agents", "/espace-agent"]);
  });
  it("keeps the page itself reachable (route and crawler rewrites stay)", () => {
    const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
    expect(read("../App.tsx")).toMatch(/path="\/terrains"/);
    expect(read("../../vercel.json")).toMatch(/\bterrains\b/);
  });
  it("an empty /terrains offers Publier mon terrain next to the alert button, and /publier opens on a plot", () => {
    const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
    const page = read("../pages/terrains.tsx");
    expect(page).toMatch(/all\.length === 0[\s\S]*href="\/publier\?type=Terrain"[\s\S]*land\.page\.publish/);
    expect(page.indexOf("biens.notify_me")).toBeLessThan(page.indexOf("land.page.publish"));
    expect(read("../pages/publier.tsx")).toMatch(/get\("type"\)/);
  });
});
