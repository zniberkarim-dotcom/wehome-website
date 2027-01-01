import { describe, expect, it } from "vitest";
import {
  formatMaxFloors,
  isLandType,
  landWarnings,
  parseDecimal,
  pricePerM2,
  priceToTotal,
  surfaceToM2,
} from "./land";

describe("land plots", () => {
  it("knows a plot by its type", () => {
    for (const t of ["Terrain", "Terrain industriel", "terrain", " Terrain agricole"]) expect(isLandType(t), t).toBe(true);
    for (const t of ["Villa", "Appartement", "Bureau", "Local", "Interterrain", "", null, undefined]) expect(isLandType(t), String(t)).toBe(false);
  });
  it("reads what is typed, with a comma or spaces, and nothing else", () => {
    expect(parseDecimal("2,5")).toBe(2.5);
    expect(parseDecimal("1 250")).toBe(1250);
    expect(parseDecimal("1 250 000")).toBe(1_250_000);
    for (const bad of ["", "abc", "-5", "1.2.3", "12m2", null, undefined]) expect(parseDecimal(bad), String(bad)).toBeNull();
  });
  it("stores hectares as m² and a price per m² as a total", () => {
    expect(surfaceToM2("2,5", "ha")).toBe(25_000);
    expect(surfaceToM2("500", "m2")).toBe(500);
    expect(surfaceToM2("0", "m2")).toBeNull();
    expect(priceToTotal("3000", "per_m2", 25_000)).toBe(75_000_000);
    expect(priceToTotal("3000", "per_m2", null)).toBeNull();
    expect(priceToTotal("2 500 000", "total", null)).toBe(2_500_000);
    expect(pricePerM2(2_500_000, 500)).toBe(5000);
    expect(pricePerM2(null, 500)).toBeNull();
  });
  it("counts as missing (the CRM gate): a surface under 50 m²; for land that is not agricultural a total under 50 000 MAD or under 50 MAD/m²", () => {
    expect(landWarnings({ surfaceM2: 30, totalMad: 900_000, city: "Casablanca" })).toEqual(["surface_small"]);
    expect(landWarnings({ surfaceM2: 49, totalMad: 5_000_000 })).toEqual(["surface_small"]);
    expect(landWarnings({ surfaceM2: 50, totalMad: 5_000_000 })).toEqual([]);
    expect(landWarnings({ surfaceM2: 2000, totalMad: 49_999, city: "Rabat" })).toEqual(["price_missing"]);
    expect(landWarnings({ surfaceM2: 30_000, totalMad: 1_000_000, city: "Rabat" })).toEqual(["price_missing"]);
    // no city, no use yet: judged as not agricultural
    expect(landWarnings({ surfaceM2: 1034, totalMad: 18_000, city: "" })).toEqual(["price_missing"]);
    expect(landWarnings({ surfaceM2: 1034, totalMad: 18_000, city: "Casablanca", use: "villa" })).toEqual(["price_missing"]);
  });
  it("the owner's three rows: TER-0003 (18 000 MAD, 1 034 m²), TER-0018 (7 m²), TER-0029 (35 002 MAD, 5 500 m²)", () => {
    expect(landWarnings({ surfaceM2: 1034, totalMad: 18_000, city: "Casablanca" })).toContain("price_missing");
    expect(landWarnings({ surfaceM2: 7, totalMad: 3500, city: "Casablanca" })).toEqual(["surface_small", "price_missing"]);
    expect(landWarnings({ surfaceM2: 5500, totalMad: 35_002, city: "Casablanca" })).toContain("price_missing");
  });
  it("between 50 and 100 MAD/m² in a city: a warning only; farmland keeps the warning only", () => {
    expect(landWarnings({ surfaceM2: 1000, totalMad: 99_000, city: "Rabat" })).toEqual(["price_per_m2_low"]);
    expect(landWarnings({ surfaceM2: 1000, totalMad: 100_000, city: "Rabat" })).toEqual([]);
    expect(landWarnings({ surfaceM2: 50_000, totalMad: 400_000, city: "Meknès", use: "agricole" })).toEqual(["price_per_m2_low"]);
    expect(landWarnings({ surfaceM2: 30_000, totalMad: 40_000, city: "Meknès", use: "agricole" })).toEqual(["price_per_m2_low"]);
    expect(landWarnings({ surfaceM2: 500, totalMad: 2_500_000, city: "Rabat" })).toEqual([]);
  });
  it("writes the height as R+n", () => {
    expect(formatMaxFloors(4)).toBe("R+4");
    expect(formatMaxFloors(0)).toBe("R+0");
    expect(formatMaxFloors(null)).toBe("");
  });
});

import { buildLandSubmission, EMPTY_LAND_INPUT, type LandFormInput } from "./land";

describe("what /publier sends for a plot", () => {
  const base: LandFormInput = { ...EMPTY_LAND_INPUT, surface: "2,5", unit: "ha", price: "3000", mode: "per_m2", use: "villa", legal: "titre" };
  it("sends m² and the total price, whatever was typed", () => {
    const r = buildLandSubmission(base);
    expect(r.ok && r.fields.surface).toBe(25_000);
    expect(r.ok && r.fields.prix).toBe(75_000_000);
    const t = buildLandSubmission({ ...base, surface: "500", unit: "m2", price: "2 500 000", mode: "total" });
    expect(t.ok && [t.fields.surface, t.fields.prix]).toEqual([500, 2_500_000]);
  });
  it("asks for the surface, the price, the use and the legal status, in that order", () => {
    expect(buildLandSubmission({ ...base, surface: "" })).toEqual({ ok: false, problem: "surface" });
    expect(buildLandSubmission({ ...base, price: "" })).toEqual({ ok: false, problem: "price" });
    expect(buildLandSubmission({ ...base, use: "" })).toEqual({ ok: false, problem: "use" });
    expect(buildLandSubmission({ ...base, legal: "" })).toEqual({ ok: false, problem: "legal" });
  });
  it("sends only the facts that are valid: out-of-range values are dropped, never sent", () => {
    const r = buildLandSubmission({ ...base, maxFloors: "4", cos: "2,5", ces: "1.5", frontage: "20", facades: "7", road: "12", water: "yes", sewer: "no" });
    expect(r.ok && r.fields).toMatchObject({ land_max_floors: 4, land_cos: 2.5, land_frontage_m: 20, land_road_width_m: 12, land_water: true, land_sewer: false });
    expect(r.ok && "land_ces" in r.fields).toBe(false);
    expect(r.ok && "land_facades" in r.fields).toBe(false);
    expect(r.ok && "land_electricity" in r.fields).toBe(false);
  });
  it("keeps AVNA for farmland only", () => {
    const a = buildLandSubmission({ ...base, avna: "yes" });
    expect(a.ok && "land_avna" in a.fields).toBe(false);
    const f = buildLandSubmission({ ...base, use: "agricole", avna: "yes" });
    expect(f.ok && f.fields.land_avna).toBe(true);
  });
});
