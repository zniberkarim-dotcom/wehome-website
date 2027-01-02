import { describe, expect, it } from "vitest";
import { MAX_AGE_DAYS, MIN_LISTINGS, priceCheckEligible, readReference, referenceUrl } from "./referencePrice";

const home = { type: "Appartement", isRental: false, price: 2_500_000, surface: 100, city: "Casablanca", neighborhood: "Anfa" };
const NOW = new Date("2027-01-02T12:00:00Z");
const sale = (over: Record<string, unknown> = {}) => ({
  sale: { value: 2_300_000, valuePerM2: 23_000, basis: "scraped", sampleSize: 24, indicative: false, confidence: "Moyenne", reasons: [], asOf: "2026-12-20", ...over },
});

describe("who is asked the question", () => {
  it("only an apartment, a studio or an office, for sale, with a price and a surface", () => {
    expect(priceCheckEligible(home)).toBe(true);
    expect(priceCheckEligible({ ...home, type: "Studio" })).toBe(true);
    expect(priceCheckEligible({ ...home, type: "Bureau" })).toBe(true);
    for (const type of ["Villa", "Duplex", "Penthouse", "Terrain", "Commerce", "Rez de jardin"]) expect(priceCheckEligible({ ...home, type }), type).toBe(false);
    expect(priceCheckEligible({ ...home, isRental: true })).toBe(false);
    expect(priceCheckEligible({ ...home, price: 0 })).toBe(false);
    expect(priceCheckEligible({ ...home, surface: 0 })).toBe(false);
    expect(priceCheckEligible({ ...home, city: "" })).toBe(false);
  });
  it("asks the API for the city, the quartier, the type and the surface", () => {
    const u = new URL(referenceUrl(home));
    expect(u.pathname).toBe("/api/v1/reference");
    expect(Object.fromEntries(u.searchParams)).toEqual({ city: "Casablanca", type: "Appartement", surface: "100", quartier: "Anfa" });
  });
});

describe("the figure is shown only when it is reliable", () => {
  it("reads the price per m² of the home, the reference level, the count and the date", () => {
    expect(readReference(sale(), home, NOW)).toEqual({ ownPerM2: 25_000, medianPerM2: 23_000, count: 24, asOf: "2026-12-20", quartier: "Anfa" });
  });
  it("says nothing when the level comes from the editorial grid", () => {
    expect(readReference(sale({ basis: "editorial", sampleSize: null }), home, NOW)).toBeNull();
  });
  it("says nothing when the listing count is missing or too small", () => {
    expect(readReference(sale({ sampleSize: null }), home, NOW)).toBeNull();
    expect(readReference(sale({ sampleSize: MIN_LISTINGS - 1 }), home, NOW)).toBeNull();
    expect(readReference(sale({ sampleSize: MIN_LISTINGS }), home, NOW)).not.toBeNull();
  });
  it("says nothing when the API flags the level as indicative, or the confidence is low", () => {
    expect(readReference(sale({ indicative: true }), home, NOW)).toBeNull();
    expect(readReference(sale({ confidence: "Faible" }), home, NOW)).toBeNull();
    expect(readReference(sale({ confidence: "Élevée" }), home, NOW)).not.toBeNull();
  });
  it("says nothing without a date: the API does not send one today", () => {
    const { asOf: _omit, ...noDate } = sale().sale as Record<string, unknown>;
    void _omit;
    expect(readReference({ sale: noDate }, home, NOW)).toBeNull();
    expect(readReference(sale({ asOf: "not a date" }), home, NOW)).toBeNull();
  });
  it("says nothing when the date is too old or in the future", () => {
    expect(readReference(sale({ asOf: "2026-08-01" }), home, NOW)).toBeNull();
    expect(readReference(sale({ asOf: "2027-03-01" }), home, NOW)).toBeNull();
    const edge = new Date(NOW.getTime() - MAX_AGE_DAYS * 86_400_000 + 3_600_000).toISOString();
    expect(readReference(sale({ asOf: edge }), home, NOW)).not.toBeNull();
  });
  it("says nothing when there is no sale side, or for a home that is not eligible", () => {
    expect(readReference({ sale: null, rental: { value: 1 } }, home, NOW)).toBeNull();
    expect(readReference({}, home, NOW)).toBeNull();
    expect(readReference(null, home, NOW)).toBeNull();
    expect(readReference(sale(), { ...home, type: "Villa" }, NOW)).toBeNull();
    expect(readReference(sale({ valuePerM2: 0 }), home, NOW)).toBeNull();
  });
});
