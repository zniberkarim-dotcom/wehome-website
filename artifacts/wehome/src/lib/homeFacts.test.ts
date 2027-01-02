import { describe, expect, it } from "vitest";
import { factLines, indexFromParam, priceText } from "./homeFacts";

// A t() that returns its key and the numbers it was given, so the test reads the structure, not the translation.
const t = (key: string, o?: Record<string, unknown>) => (o ? `${key}:${Object.values(o).join(",")}` : key);

describe("price", () => {
  it("rent per month, sale as is, no price said plainly", () => {
    expect(priceText({ price: 45000, isRental: true }, t)).toMatch(/45.000.*MAD.*card\.per_month/);
    expect(priceText({ price: 2500000, isRental: false }, t)).not.toContain("per_month");
    expect(priceText({ price: 0, isRental: false }, t)).toBe("home.price_on_request");
  });
});

describe("two lines of facts", () => {
  it("bedrooms, bathrooms and surface, then furnished, floor and reference", () => {
    expect(factLines({ beds: 3, baths: 2, surface: 220, furnished: true, floor: "5", reference: "WEH-1" }, t)).toEqual([
      "one.bedrooms:3 · one.bathrooms:2 · 220 m²",
      "one.furnished · one.floor:5 · one.reference:WEH-1",
    ]);
  });
  it("leaves out what is not known", () => {
    expect(factLines({ surface: 0, furnished: false, reference: "WEH-1" }, t)).toEqual(["", "one.reference:WEH-1"]);
    expect(factLines({ beds: 2, surface: 80, furnished: false, floor: "RDC" }, t)).toEqual(["one.bedrooms:2 · 80 m²", ""]);
  });
});

describe("which home is shown", () => {
  it("the n of the address is 1-based and stays inside the list", () => {
    expect(indexFromParam(undefined, 12)).toBe(0);
    expect(indexFromParam(1, 12)).toBe(0);
    expect(indexFromParam(12, 12)).toBe(11);
    expect(indexFromParam(99, 12)).toBe(11);
    expect(indexFromParam(0, 12)).toBe(0);
    expect(indexFromParam(3, 0)).toBe(0);
  });
});
