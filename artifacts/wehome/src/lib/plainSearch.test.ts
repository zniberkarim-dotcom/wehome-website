import { describe, expect, it } from "vitest";
import type { Place } from "./geo";
import { buildSearchUrl } from "./data";
import { criteriaOf, fold, isEmptySearch, isLandOnly, parseNumber, parsePlainSearch, removeSpan, resultsAddress, toFilterParams } from "./plainSearch";

const casa = { slug: "casablanca", name: "Casablanca" };
const place = (p: Partial<Place> & Pick<Place, "type" | "slug" | "name">): Place => ({
  name_ar: null,
  city: null,
  province: null,
  region: null,
  label: p.name,
  validated: true,
  listings: 0,
  matched_on: null,
  aliases: [],
  ...p,
});
const PLACES: Place[] = [
  place({ type: "city", slug: "casablanca", name: "Casablanca", listings: 28, aliases: ["casa", "casablanca ville", "dar el beida"] }),
  place({ type: "city", slug: "rabat", name: "Rabat", listings: 0, aliases: ["rabat", "rabat ville"] }),
  place({ type: "city", slug: "sale", name: "Salé", listings: 0, aliases: ["sale"] }),
  place({ type: "city", slug: "bouskoura", name: "Bouskoura", listings: 0, aliases: ["bouskoura"] }),
  place({ type: "quartier", slug: "bouskoura", name: "Bouskoura", city: casa, listings: 3, label: "Bouskoura, Casablanca", aliases: ["bouskoura", "bouskoura ville verte"] }),
  place({ type: "quartier", slug: "ain-diab-corniche", name: "Ain Diab / Corniche", city: casa, listings: 3, aliases: ["ain diab", "ain diab corniche"] }),
  place({ type: "quartier", slug: "casablanca-marina", name: "Casablanca Marina", city: casa, listings: 1, aliases: ["marina casa", "casablanca marina"] }),
  place({ type: "quartier", slug: "anfa", name: "Anfa", city: casa, listings: 3, aliases: ["anfa"] }),
];

const parse = (t: string) => parsePlainSearch(t, PLACES);
const crit = (t: string) => criteriaOf(parse(t));
const unknownWords = (t: string) => parse(t).unknown.map((u) => u.text);

describe("fold keeps every position", () => {
  it("one character out for each character in", () => {
    for (const s of ["Où voulez-vous vivre ?", "Rez-de-jardin à Salé", "œuvre Æ ç é ’", "m² 1 800 000 dh"]) expect(fold(s)).toHaveLength(s.length);
  });
  it("lower case, no accents", () => expect(fold("Éléphant À L’Ouest")).toBe("elephant a l'ouest"));
});

describe("numbers", () => {
  it("reads spaces, dots and a decimal comma", () => {
    expect(parseNumber("17")).toBe(17);
    expect(parseNumber("1,8")).toBe(1.8);
    expect(parseNumber("1 800 000")).toBe(1800000);
    expect(parseNumber("1.800.000")).toBe(1800000);
    expect(parseNumber("6 000")).toBe(6000);
    expect(parseNumber("1.800", true)).toBe(1.8);
  });
});

describe("the example of the home page", () => {
  const r = parse("villa à Bouskoura, 4 chambres, moins de 17 millions");
  it("understands the type, the place, the bedrooms and the budget", () => {
    expect(r.items.map((i) => i.kind).sort()).toEqual(["bedrooms", "budget", "place", "transaction", "type"]);
    const c = criteriaOf(r);
    expect(c.types).toEqual(["Villa"]);
    expect(c.placeKeys).toEqual(["casablanca/bouskoura"]);
    expect(c.chambres).toEqual([4]);
    expect(c.prixMax).toBe(17_000_000);
    expect(c.prixMin).toBeUndefined();
  });
  it("says a sale from the size of the budget, and marks it as inferred", () => {
    expect(r.transaction).toBe("Vente");
    const t = r.items.find((i) => i.kind === "transaction");
    expect(t && "inferred" in t && t.inferred).toBe(true);
  });
  it("has nothing left over", () => expect(r.unknown).toEqual([]));
  it("picks the quartier that has listings, not the city of the same name", () => {
    expect(crit("Bouskoura").placeKeys).toEqual(["casablanca/bouskoura"]);
  });
});

describe("sale or rent", () => {
  it.each([
    ["appartement à louer à Rabat", "Location"],
    ["location appartement Rabat", "Location"],
    ["apartment for rent in Rabat", "Location"],
    ["villa à vendre Casablanca", "Vente"],
    ["acheter une villa", "Vente"],
    ["house for sale", "Vente"],
  ])("%s", (text, expected) => expect(parse(text).transaction).toBe(expected));
  it("a word beats the size of the budget", () => {
    const r = parse("à louer 20 millions");
    expect(r.transaction).toBe("Location");
    expect(r.items.some((i) => i.kind === "transaction" && i.inferred)).toBe(false);
  });
  it("a small budget with no word is a rent, a large one a price", () => {
    expect(parse("appartement 6000 dh").transaction).toBe("Location");
    expect(parse("appartement 2 millions").transaction).toBe("Vente");
  });
  it("no word and no budget: no transaction (the page shows both)", () => {
    expect(parse("villa Bouskoura").transaction).toBeUndefined();
  });
  it("'sale' in English is not the city Salé", () => {
    const r = parse("apartment for sale");
    expect(r.items.some((i) => i.kind === "place")).toBe(false);
  });
});

describe("budget", () => {
  it.each([
    ["17 millions", { prixMax: 17_000_000 }],
    ["moins de 17 millions", { prixMax: 17_000_000 }],
    ["1,8 M", { prixMax: 1_800_000 }],
    ["1,8M", { prixMax: 1_800_000 }],
    ["12 MDH", { prixMax: 12_000_000 }],
    ["12 mdh", { prixMax: 12_000_000 }],
    ["6000 dh", { prixMax: 6000 }],
    ["6 000 dh", { prixMax: 6000 }],
    ["6000 MAD", { prixMax: 6000 }],
    ["6k dh", { prixMax: 6000 }],
    ["2 milliards", { prixMax: 2_000_000_000 }],
    ["budget 2M", { prixMax: 2_000_000 }],
    ["max 3 millions", { prixMax: 3_000_000 }],
    ["jusqu'à 3 millions", { prixMax: 3_000_000 }],
    ["under 3 million", { prixMax: 3_000_000 }],
    ["plus de 2 millions", { prixMin: 2_000_000 }],
    ["à partir de 8000 dh", { prixMin: 8000 }],
    ["at least 2M", { prixMin: 2_000_000 }],
    ["entre 2 et 3 millions", { prixMin: 2_000_000, prixMax: 3_000_000 }],
    ["entre 1,5 M et 2,5 M", { prixMin: 1_500_000, prixMax: 2_500_000 }],
    ["between 5000 and 8000 dh", { prixMin: 5000, prixMax: 8000 }],
    ["de 5000 à 8000 dh", { prixMin: 5000, prixMax: 8000 }],
    ["1 800 000 dh", { prixMax: 1_800_000 }],
  ])("%s", (text, expected) => {
    const c = crit(`appartement ${text}`);
    expect({ prixMin: c.prixMin, prixMax: c.prixMax }).toEqual({ prixMin: undefined, prixMax: undefined, ...expected });
  });
  it("a small number with no unit is not money (from 1 000 it is: see plainSearch.places.test.ts)", () => {
    expect(crit("appartement 250").prixMax).toBeUndefined();
    expect(unknownWords("appartement 250")).toEqual(["250"]);
  });
  it("a number after 'budget' is money", () => expect(crit("budget 6000").prixMax).toBe(6000));
  it("surface and bedrooms are not read as money", () => {
    const c = crit("appartement 120 m2 3 chambres");
    expect(c.prixMax).toBeUndefined();
    expect(c.surfaceMin).toBe(120);
    expect(c.chambres).toEqual([3]);
  });
});

describe("bedrooms", () => {
  it.each([
    ["4 chambres", [4]],
    ["4 ch", [4]],
    ["4 bedrooms", [4]],
    ["une chambre", [1]],
    ["trois chambres", [3]],
    ["3 ou 4 chambres", [3, 4]],
    ["3 à 5 chambres", [3, 4, 5]],
    ["2-3 chambres", [2, 3]],
    ["4 chambres et plus", [4, 5]],
    ["4+ chambres", [4, 5]],
    ["at least 3 bedrooms", [3, 4, 5]],
    ["au moins 2 chambres", [2, 3, 4, 5]],
    ["8 chambres", [5]],
  ])("%s", (text, expected) => expect(crit(`villa ${text}`).chambres).toEqual(expected));
  it("no bedrooms word: no bedrooms", () => expect(crit("villa Bouskoura").chambres).toBeUndefined());
});

describe("surface", () => {
  it.each([
    ["120 m2", { surfaceMin: 120 }],
    ["120 m²", { surfaceMin: 120 }],
    ["plus de 100 m²", { surfaceMin: 100 }],
    ["au moins 80 m2", { surfaceMin: 80 }],
    ["moins de 60 m²", { surfaceMax: 60 }],
    ["120 mètres carrés", { surfaceMin: 120 }],
    ["120 sqm", { surfaceMin: 120 }],
  ])("%s", (text, expected) => {
    const c = crit(`appartement ${text}`);
    expect({ surfaceMin: c.surfaceMin, surfaceMax: c.surfaceMax }).toEqual({ surfaceMin: undefined, surfaceMax: undefined, ...expected });
  });
});

describe("types", () => {
  it.each([
    ["appartement", ["Appartement"]],
    ["appart", ["Appartement"]],
    ["apartment", ["Appartement"]],
    ["studio", ["Studio"]],
    ["villa", ["Villa"]],
    ["villas", ["Villa"]],
    ["duplex", ["Duplex"]],
    ["triplex", ["Triplex"]],
    ["penthouse", ["Penthouse"]],
    ["rez-de-jardin", ["Rez de jardin"]],
    ["rez de jardin", ["Rez de jardin"]],
    ["bureau", ["Bureau"]],
    ["bureaux", ["Bureau"]],
    ["office", ["Bureau"]],
    ["local commercial", ["Commerce"]],
    ["terrain", ["Terrain"]],
    ["villa ou appartement", ["Appartement", "Villa"]],
  ])("%s", (text, expected) => expect(crit(text).types.sort()).toEqual([...expected].sort()));
  it("only plots go to the plots page", () => {
    expect(isLandOnly(crit("terrain à Casablanca"))).toBe(true);
    expect(isLandOnly(crit("terrain ou villa"))).toBe(false);
    expect(isLandOnly(crit("villa"))).toBe(false);
  });
});

describe("places", () => {
  it("one place, several places, by name or by alias", () => {
    expect(crit("appartement Casa").placeKeys).toEqual(["casablanca"]);
    expect(crit("appartement Marina Casa").placeKeys).toEqual(["casablanca/casablanca-marina"]);
    expect(crit("appartement Ain Diab").placeKeys).toEqual(["casablanca/ain-diab-corniche"]);
    expect(crit("villa à Anfa ou Bouskoura").placeKeys.sort()).toEqual(["casablanca/anfa", "casablanca/bouskoura"]);
    expect(crit("villa Rabat et Casablanca").placeKeys.sort()).toEqual(["casablanca", "rabat"]);
  });
  it("the longest spelling wins", () => {
    expect(crit("appartement Casablanca Marina").placeKeys).toEqual(["casablanca/casablanca-marina"]);
  });
  it("accents and capitals do not matter", () => {
    expect(crit("APPARTEMENT À SALÉ").placeKeys).toEqual(["sale"]);
  });
  it("the same place twice counts once", () => {
    expect(crit("Anfa anfa").placeKeys).toEqual(["casablanca/anfa"]);
  });
  it("without a reference, places are not read and are reported", () => {
    const r = parsePlainSearch("villa à Bouskoura", []);
    expect(r.items.map((i) => i.kind)).toEqual(["type"]);
    expect(r.unknown.map((u) => u.text)).toEqual(["Bouskoura"]);
  });
});

describe("furnished and features", () => {
  it("reads them in French and English", () => {
    expect(crit("appartement meublé").furnished).toBe(true);
    expect(crit("furnished apartment").furnished).toBe(true);
    expect(crit("villa avec piscine et jardin").features.sort()).toEqual(["Jardin", "Piscine"]);
    expect(crit("appartement terrasse vue mer").features.sort()).toEqual(["Terrasse", "Vue mer"]);
    expect(crit("apartment with sea view and pool").features.sort()).toEqual(["Piscine", "Vue mer"]);
    expect(crit("villa vue sur la mer").features).toEqual(["Vue mer"]);
  });
  it("'non meublé' is not 'meublé': it is reported, not filtered", () => {
    const r = parse("appartement non meublé");
    expect(criteriaOf(r).furnished).toBeUndefined();
    expect(r.unknown.map((u) => u.text)).toEqual(["non meublé"]);
  });
});

describe("what is not understood", () => {
  it("lists the words, in order", () => {
    expect(unknownWords("villa Bouskoura avec hammam et cheminée")).toEqual(["hammam", "cheminée"]);
  });
  it("does not report connectors", () => {
    expect(unknownWords("je cherche un appartement à louer dans le quartier")).toEqual(["quartier"]);
  });
  it("the words of a full sentence in English", () => {
    const r = parse("I am looking for a 3 bedroom apartment to rent in Rabat under 9000 dh");
    const c = criteriaOf(r);
    expect(c.types).toEqual(["Appartement"]);
    expect(c.chambres).toEqual([3]);
    expect(c.placeKeys).toEqual(["rabat"]);
    expect(c.prixMax).toBe(9000);
    expect(r.transaction).toBe("Location");
    expect(r.unknown.map((u) => u.text)).toEqual(["am"]);
  });
  it("nothing typed, nothing understood", () => {
    const r = parse("   ");
    expect(r.items).toEqual([]);
    expect(r.unknown).toEqual([]);
    expect(isEmptySearch(criteriaOf(r))).toBe(true);
  });
  it("only gibberish is not a search", () => {
    const r = parse("blablabla");
    expect(isEmptySearch(criteriaOf(r))).toBe(true);
    expect(r.unknown.map((u) => u.text)).toEqual(["blablabla"]);
  });
});

describe("removing an item removes its words", () => {
  it("cuts the words and the separator", () => {
    const text = "villa à Bouskoura, 4 chambres, moins de 17 millions";
    const r = parse(text);
    const bed = r.items.find((i) => i.kind === "bedrooms")!;
    expect("span" in bed && bed.span).toBeTruthy();
    const next = removeSpan(text, (bed as { span: [number, number] }).span);
    expect(next).toBe("villa à Bouskoura, moins de 17 millions");
    expect(crit(next).chambres).toBeUndefined();
  });
  it("the last and the first item", () => {
    expect(removeSpan("villa, 4 chambres", [7, 17])).toBe("villa");
    expect(removeSpan("villa, 4 chambres", [0, 5])).toBe("4 chambres");
  });
  it("an inferred sale has no words: it is dismissed by id", () => {
    const r = parsePlainSearch("appartement 2 millions", PLACES, { dismissed: ["transaction:inferred"] });
    expect(r.transaction).toBeUndefined();
    expect(r.items.some((i) => i.kind === "transaction")).toBe(false);
  });
});

describe("from what was understood to an address", () => {
  const url = (t: string) => resultsAddress(crit(t), buildSearchUrl);
  it("one place and a sale: the clean address, one home at a time", () => {
    expect(url("villa à Bouskoura à vendre")).toBe("/acheter/casablanca/bouskoura?types=Villa&vue=un");
  });
  it("a rent with a budget", () => {
    expect(url("appartement à louer à Rabat moins de 9000 dh")).toBe("/louer/rabat?types=Appartement&prix_max=9000&vue=un");
  });
  it("several places go in the address", () => {
    expect(url("villa à vendre Anfa ou Bouskoura")).toContain("lieu=casablanca%2Fanfa%2Ccasablanca%2Fbouskoura");
  });
  it("no transaction: both, on /biens", () => {
    expect(url("villa Bouskoura")).toMatch(/^\/biens\?/);
  });
  it("plots go to their own page, with the city", () => {
    expect(url("terrain Casablanca 500 m2")).toBe("/terrains?ville=Casablanca&surface_min=500");
  });
  it("the filters carry the bedrooms, surface, furnished and features", () => {
    const p = toFilterParams(crit("appartement à louer meublé 2 chambres 80 m2 piscine"));
    expect(p).toMatchObject({ transaction: "Location", types: ["Appartement"], chambres: [2], surface_min: 80, is_furnished: true, features: ["Piscine"] });
  });
});
