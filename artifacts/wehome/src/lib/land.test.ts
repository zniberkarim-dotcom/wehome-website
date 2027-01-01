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
  it("warns, never blocks: under 50 m², under 100 MAD/m² in a city (not for farmland)", () => {
    expect(landWarnings({ surfaceM2: 30, totalMad: 900_000, city: "Casablanca" })).toEqual(["surface_small"]);
    expect(landWarnings({ surfaceM2: 1034, totalMad: 18_000, city: "Casablanca" })).toEqual(["price_per_m2_low"]);
    expect(landWarnings({ surfaceM2: 1034, totalMad: 18_000, city: "" })).toEqual([]);
    expect(landWarnings({ surfaceM2: 50_000, totalMad: 400_000, city: "Meknès", use: "agricole" })).toEqual([]);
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
