import { describe, expect, it } from "vitest";
import type { Property } from "./data";
import type { LandFacts } from "./land";
import { filterLand, landCities, landFiltersToQuery, parseLandFilters } from "./landSearch";

const facts = (o: Partial<LandFacts> = {}): LandFacts => ({
  use: "villa", legalStatus: "titre", maxFloors: null, cos: null, ces: null, frontageM: null, facades: null,
  roadWidthM: null, water: null, electricity: null, sewer: null, avna: null, ...o,
});
const plot = (id: string, o: Partial<Property> = {}, land: Partial<LandFacts> = {}): Property =>
  ({ id, title: id, type: "Terrain", transaction: "Vente", location: "", city: "Casablanca", price: 2_500_000, isRental: false, surface: 500, furnished: false, description: "", gradientClass: "", land: facts(land), ...o }) as Property;

const ALL = [
  plot("a", {}, {}), // 5 000 MAD/m²
  plot("b", { city: "Rabat", price: 9_000_000, surface: 1500 }, { use: "commerce", legalStatus: "melkia" }), // 6 000
  plot("c", { city: "Meknès", price: 400_000, surface: 40_000 }, { use: "agricole", legalStatus: "requisition" }), // 10
  plot("d", { city: "Casablanca", price: 0, surface: 0 }, { use: null, legalStatus: null }),
];

describe("/terrains filters", () => {
  it("reads and writes the address, ignoring what it does not know", () => {
    const f = parseLandFilters("?ville=Rabat&usage=commerce&titre=1&surface_min=1 000&prix_max=9000000&m2_min=abc&tri=prix_asc");
    expect(f).toMatchObject({ city: "Rabat", use: "commerce", titledOnly: true, priceMax: 9_000_000, sort: "prix_asc" });
    expect(f.perM2Min).toBeUndefined();
    expect(parseLandFilters("usage=castle&tri=zzz")).toMatchObject({ use: undefined, sort: undefined });
    expect(landFiltersToQuery(parseLandFilters("ville=Rabat&usage=villa&titre=1"))).toBe("ville=Rabat&usage=villa&titre=1");
    expect(landFiltersToQuery({})).toBe("");
  });
  it("filters on city, use and titled, without caring for accents or case", () => {
    expect(filterLand(ALL, { city: "casablanca" }).map((p) => p.id)).toEqual(["a", "d"]);
    expect(filterLand(ALL, { use: "agricole" }).map((p) => p.id)).toEqual(["c"]);
    expect(filterLand(ALL, { titledOnly: true }).map((p) => p.id)).toEqual(["a"]);
    expect(filterLand(ALL, { city: "MEKNES" }).map((p) => p.id)).toEqual(["c"]);
  });
  it("filters on surface, total price and price per m²; an unknown figure never passes a range", () => {
    expect(filterLand(ALL, { surfaceMin: 1000 }).map((p) => p.id)).toEqual(["b", "c"]);
    expect(filterLand(ALL, { priceMax: 3_000_000 }).map((p) => p.id)).toEqual(["a", "c"]);
    expect(filterLand(ALL, { perM2Min: 5000, perM2Max: 5500 }).map((p) => p.id)).toEqual(["a"]);
    expect(filterLand(ALL, { perM2Max: 100 }).map((p) => p.id)).toEqual(["c"]);
  });
  it("sorts, unknown figures last", () => {
    expect(filterLand(ALL, { sort: "prix_asc" }).map((p) => p.id)).toEqual(["c", "a", "b", "d"]);
    expect(filterLand(ALL, { sort: "surface" }).map((p) => p.id)).toEqual(["c", "b", "a", "d"]);
    expect(filterLand(ALL, { sort: "m2_asc" }).map((p) => p.id)).toEqual(["c", "a", "b", "d"]);
  });
  it("lists the cities that have a plot", () => {
    expect(landCities(ALL)).toEqual(["Casablanca", "Meknès", "Rabat"]);
  });
});
