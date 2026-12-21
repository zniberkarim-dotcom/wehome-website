import { afterEach, describe, expect, it, vi } from "vitest";

// data.ts imports the Supabase client, which calls createClient() at module load: stub it.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));
import {
  EMPTY_PLACE,
  flagFreePlaces,
  normalizePlace,
  placeKey,
  placeMatchesText,
  placeUrl,
  slugifyPlace,
  type Place,
} from "./geo";
import { buildSearchUrl, parseFilterParams, propertyInPlace } from "./data";

const place = (over: Partial<Place>): Place => ({
  type: "quartier",
  slug: "maarif",
  name: "Maârif",
  name_ar: null,
  city: { slug: "casablanca", name: "Casablanca" },
  province: null,
  region: null,
  label: "Maârif, Casablanca",
  validated: true,
  listings: 2,
  matched_on: null,
  aliases: ["maarif", "maarif extension"],
  ...over,
});
const casablanca = place({
  type: "city",
  slug: "casablanca",
  name: "Casablanca",
  city: null,
  label: "Casablanca",
  aliases: ["casablanca", "casa", "dar el beida"],
});

describe("normalisation and slugs", () => {
  it("folds accents, case and punctuation; keeps Arabic letters", () => {
    expect(normalizePlace("  Maârif ")).toBe("maarif");
    expect(normalizePlace("Fès")).toBe("fes");
    expect(normalizePlace("Aïn-Sebaâ")).toBe("ain sebaa");
    expect(normalizePlace("الدار البيضاء")).toBe("الدار البيضاء");
    expect(normalizePlace(null)).toBe("");
  });
  it("makes clean url segments", () => {
    expect(slugifyPlace("Maârif")).toBe("maarif");
    expect(slugifyPlace("Route de Sidi Maarouf")).toBe("route-de-sidi-maarouf");
    expect(slugifyPlace("Fès")).toBe("fes");
  });
  it("matches a text against a place's name and spellings", () => {
    expect(placeMatchesText(casablanca, "Casa")).toBe(true);
    expect(placeMatchesText(casablanca, "CASABLANCA")).toBe(true);
    expect(placeMatchesText(casablanca, "Rabat")).toBe(false);
    expect(placeMatchesText(casablanca, "")).toBe(false);
    expect(placeMatchesText(place({}), "Maarif")).toBe(true);
  });
});

describe("clean urls", () => {
  it("keys a city and a quartier", () => {
    expect(placeKey(casablanca)).toBe("casablanca");
    expect(placeKey(place({}))).toBe("casablanca/maarif");
  });
  it("builds /acheter and /louer paths, and falls back to /biens without a transaction", () => {
    expect(placeUrl("casablanca/maarif", "Vente")).toBe("/acheter/casablanca/maarif");
    expect(placeUrl("rabat", "Location")).toBe("/louer/rabat");
    expect(placeUrl("rabat")).toBe("/biens?lieu=rabat");
    expect(placeUrl(undefined, "Vente")).toBe("/acheter");
  });
  it("puts a place and a transaction in the path, the other filters in the query", () => {
    expect(buildSearchUrl({ transaction: "Vente", place: "casablanca/maarif" })).toBe(
      "/acheter/casablanca/maarif"
    );
    expect(
      buildSearchUrl({ transaction: "Location", place: "rabat", prix_max: 8000, types: ["Villa"] })
    ).toBe("/louer/rabat?types=Villa&prix_max=8000");
    expect(buildSearchUrl({ place: "rabat" })).toBe("/biens?lieu=rabat");
  });
  it("keeps free text as a text filter, and refuses a place that is not a clean key", () => {
    expect(buildSearchUrl({ transaction: "Vente", city: "Martil" })).toBe(
      "/biens?transaction=Vente&ville=Martil"
    );
    expect(buildSearchUrl({ transaction: "Vente", place: "../admin" })).toBe(
      "/biens?transaction=Vente"
    );
    expect(parseFilterParams("?lieu=casablanca/maarif").place).toBe("casablanca/maarif");
  });
});

describe("a listing in a place", () => {
  const listing = (city: string, neighborhood: string) => ({ city, neighborhood });
  it("matches a city on any spelling", () => {
    expect(propertyInPlace(listing("Casa", ""), casablanca)).toBe(true);
    expect(propertyInPlace(listing("Rabat", ""), casablanca)).toBe(false);
  });
  it("matches a quartier on any spelling, inside its own city only", () => {
    expect(propertyInPlace(listing("Casablanca", "Maarif"), place({}))).toBe(true);
    expect(propertyInPlace(listing("Casablanca", "Maârif"), place({}))).toBe(true);
    expect(propertyInPlace(listing("Rabat", "Maarif"), place({}))).toBe(false);
    expect(propertyInPlace(listing("Casablanca", "Gauthier"), place({}))).toBe(false);
    expect(propertyInPlace({ city: undefined, neighborhood: undefined }, place({}))).toBe(false);
  });
});

describe("flagging free text", () => {
  afterEach(() => vi.unstubAllGlobals());
  const sent = () => {
    const f = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", f);
    return f;
  };
  it("sends only text the reference did not provide, as a short place string", () => {
    const f = sent();
    flagFreePlaces("publier", [
      { field: "city", value: { text: "Martil", place: null } },
      { field: "quartier", value: { text: "Hay Nahda", place: null }, city: casablanca },
      { field: "city", value: { text: "Casablanca", place: casablanca } },
      { field: "quartier", value: EMPTY_PLACE },
      { field: "quartier", value: { text: "x", place: null } },
    ]);
    expect(f).toHaveBeenCalledTimes(2);
    const bodies = f.mock.calls.map((c) => JSON.parse(c[1].body as string));
    expect(bodies[0]).toEqual({ field: "city", value: "Martil", source: "publier" });
    expect(bodies[1]).toEqual({
      field: "quartier",
      value: "Hay Nahda",
      city: "casablanca",
      source: "publier",
    });
    expect(f.mock.calls[0][0]).toMatch(/\/api\/v1\/geo\/flag$/);
  });
  it("never throws when the call fails", () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(() =>
      flagFreePlaces("contact", [{ field: "city", value: { text: "Martil", place: null } }])
    ).not.toThrow();
  });
});
