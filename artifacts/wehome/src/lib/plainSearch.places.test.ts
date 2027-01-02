/**
 * The plain-words search against the REAL answers of the places API (src/lib/__fixtures__/geo-answers.json, recorded from
 * GET /api/v1/geo/places on 2027-01-02: the cities and quartiers with homes, then every query the parser sends).
 */
import { describe, expect, it } from "vitest";
import fx from "./__fixtures__/geo-answers.json";
import type { Place } from "./geo";
import { criteriaOf, parsePlainSearch, removeSpan, unknownGroups, understandWith, type PlainItem } from "./plainSearch";

const BASE = [...fx.cities, ...fx.quartiers] as unknown as Place[];
const ANSWERS = fx.answers as unknown as Record<string, Place[]>;

async function run(text: string) {
  const sent: string[] = [];
  const result = await understandWith(text, BASE, [], async (q) => {
    sent.push(q);
    return ANSWERS[q.trim().toLowerCase()] ?? [];
  });
  return { result, sent, crit: criteriaOf(result) };
}
const places = (items: PlainItem[]) => items.filter((i): i is Extract<PlainItem, { kind: "place" }> => i.kind === "place").map((i) => i.place);
const choices = (items: PlainItem[]) => items.filter((i): i is Extract<PlainItem, { kind: "choice" }> => i.kind === "choice");

describe("a name that exists in several cities", () => {
  it("Marina: the only city with homes online under that name or an alias → Casablanca Marina", async () => {
    const { result, crit } = await run("Marina");
    expect(crit.placeKeys).toEqual(["casablanca/casablanca-marina"]);
    expect(choices(result.items)).toHaveLength(0);
    expect(result.unknown).toEqual([]);
  });
  it("Marina Casablanca: the city of the sentence, and the city is not a second place", async () => {
    const { result, crit } = await run("Marina Casablanca");
    expect(crit.placeKeys).toEqual(["casablanca/casablanca-marina"]);
    expect(places(result.items)).toHaveLength(1);
  });
  it("Marina Agadir: the place of that city, though it has no homes", async () => {
    const { result, crit, sent } = await run("Marina Agadir");
    expect(crit.placeKeys).toEqual(["agadir/marina"]);
    expect(places(result.items)).toHaveLength(1);
    expect(sent).toEqual(["Marina Agadir", "Marina", "Agadir"]); // the group first, then the single words
  });
  it("Agdal: no city, no homes anywhere → a short choice, and the arrow searches all of them", async () => {
    const { result, crit } = await run("Agdal");
    const [choice] = choices(result.items);
    expect(choices(result.items)).toHaveLength(1);
    expect(choice.options.map((o) => o.city?.name).sort()).toEqual(["Fès", "Marrakech", "Oujda", "Rabat"]);
    expect(places(result.items)).toHaveLength(0);
    expect(crit.placeKeys.sort()).toEqual(["fes/agdal", "marrakech/agdal", "oujda/agdal", "rabat/agdal"]);
  });
  it("Agdal Rabat: the place in the named city; Rabat is not added as a second place", async () => {
    const { result, crit } = await run("Agdal Rabat");
    expect(crit.placeKeys).toEqual(["rabat/agdal"]);
    expect(places(result.items)).toHaveLength(1);
    expect(choices(result.items)).toHaveLength(0);
    expect(result.unknown).toEqual([]);
  });
  it("removing that place removes both words", async () => {
    const { result } = await run("villa Agdal Rabat");
    const item = result.items.find((i) => i.kind === "place");
    expect(item && "span" in item && item.span ? removeSpan("villa Agdal Rabat", item.span) : "").toBe("villa");
  });
  it("one tap on a city writes it after the name, and the sentence then names its city", async () => {
    const first = await run("Agdal");
    const [choice] = choices(first.result.items);
    const rabat = choice.options.find((o) => o.city?.slug === "rabat")!;
    const next = `${"Agdal".slice(0, choice.span[0])}${choice.phrase} ${rabat.city!.name}`;
    expect(next).toBe("Agdal Rabat");
    expect((await run(next)).crit.placeKeys).toEqual(["rabat/agdal"]);
  });
  it("Hay Riad: found as two words, in two cities, no homes → a choice", async () => {
    const { result, sent } = await run("Hay Riad");
    expect(sent).toEqual(["Hay Riad"]); // never "Hay" and "Riad" alone
    const [choice] = choices(result.items);
    expect(choice.options.map((o) => o.city?.slug).sort()).toEqual(["el-jadida", "rabat"]);
    expect(result.unknown).toEqual([]);
  });
  it("Hay Riad Rabat and Haut Agdal", async () => {
    expect((await run("Hay Riad Rabat")).crit.placeKeys).toEqual(["rabat/hay-riad"]);
    expect((await run("Haut Agdal")).crit.placeKeys).toEqual(["rabat/haut-agdal"]);
  });
});

describe("Anfa is the quartier, not the whole city", () => {
  it("Anfa max 3000000", async () => {
    const { result, crit, sent } = await run("Anfa max 3000000");
    expect(crit.placeKeys).toEqual(["casablanca/anfa-anfa-superieur"]);
    expect(crit.prixMax).toBe(3_000_000);
    expect(crit.transaction).toBe("Vente");
    expect(result.unknown).toEqual([]);
    expect(sent).toEqual([]); // nothing to ask: "anfa" is known, and a number is never sent
  });
  it("even when Casablanca has the listings and 'anfa' is its alias", () => {
    const city = BASE.find((p) => p.type === "city" && p.slug === "casablanca")!;
    expect(city.aliases).toContain("anfa");
    expect(city.listings).toBeGreaterThan(2);
    expect(criteriaOf(parsePlainSearch("Anfa", BASE)).placeKeys).toEqual(["casablanca/anfa-anfa-superieur"]);
  });
  it("Casablanca alone is still the city", () => {
    expect(criteriaOf(parsePlainSearch("villa Casablanca", BASE)).placeKeys).toEqual(["casablanca"]);
  });
});

describe("amounts with no unit", () => {
  it("Maarif 2 chambres 6000: a budget (a rent, by its size), and Maarif is asked of the reference", async () => {
    const { result, crit, sent } = await run("Maarif 2 chambres 6000");
    expect(crit.placeKeys).toEqual(["casablanca/maarif"]);
    expect(crit.chambres).toEqual([2]);
    expect(crit.prixMax).toBe(6000);
    expect(crit.transaction).toBe("Location");
    expect(result.items.find((i) => i.kind === "transaction")).toMatchObject({ inferred: true });
    expect(sent).toEqual(["Maarif"]);
  });
  it("location Racine max 15000", async () => {
    const { crit, sent, result } = await run("location Racine max 15000");
    expect(crit).toMatchObject({ transaction: "Location", placeKeys: ["casablanca/racine"], prixMax: 15000 });
    expect(result.items.find((i) => i.kind === "transaction")).not.toHaveProperty("inferred");
    expect(sent).toEqual([]);
  });
  it("appartement 3 chambres à la Marina, vue mer, max 50000", async () => {
    const { result, crit, sent } = await run("appartement 3 chambres à la Marina, vue mer, max 50000");
    expect(crit).toMatchObject({ types: ["Appartement"], chambres: [3], features: ["Vue mer"], placeKeys: ["casablanca/casablanca-marina"], prixMax: 50000 });
    expect(result.unknown).toEqual([]);
    expect(sent).toEqual(["Marina"]);
  });
  const budget = (t: string) => criteriaOf(parsePlainSearch(t, BASE));
  it("a bare number of 1000 or more is a budget; a smaller one is not", () => {
    expect(budget("max 50000").prixMax).toBe(50000);
    expect(budget("villa 1 800 000").prixMax).toBe(1_800_000);
    expect(budget("appartement 1000").prixMax).toBe(1000);
    expect(budget("appartement 999").prixMax).toBeUndefined();
    expect(budget("villa min 2000000").prixMin).toBe(2_000_000);
    expect(budget("appartement entre 5000 et 8000")).toMatchObject({ prixMin: 5000, prixMax: 8000 });
  });
  it("a year from 2020 to 2040 is not a budget, unless a budget word stands before it", () => {
    expect(budget("appartement 2025").prixMax).toBeUndefined();
    expect(budget("appartement 2040").prixMax).toBeUndefined();
    expect(budget("appartement 2019").prixMax).toBe(2019);
    expect(budget("appartement 2041").prixMax).toBe(2041);
    expect(budget("appartement max 2025").prixMax).toBe(2025);
    expect(budget("appartement budget 2030").prixMax).toBe(2030);
    expect(budget("appartement entre 2020 et 2030").prixMax).toBeUndefined();
  });
  it("a phone number, a number inside a word, surface and bedrooms are not money", () => {
    expect(budget("appartement 0661234567").prixMax).toBeUndefined();
    expect(budget("appartement f3000").prixMax).toBeUndefined();
    const c = budget("appartement 120 m2 3 chambres");
    expect(c.prixMax).toBeUndefined();
    expect(c.surfaceMin).toBe(120);
  });
});

describe("what is asked of the reference", () => {
  it("groups of 3 then 2 words, adjacent unknown words only, never a number", () => {
    const text = "appartement Hay El Fath 2 chambres Dar Bouazza";
    const unknown = parsePlainSearch(text, []).unknown;
    expect(unknownGroups(text, unknown)).toEqual(["Hay El Fath", "Hay El", "El Fath", "Dar Bouazza"]);
  });
  it("a connector breaks a group; an understood word is not in one", () => {
    const text = "villa à Hay Riad avec piscine";
    expect(unknownGroups(text, parsePlainSearch(text, []).unknown)).toEqual(["Hay Riad"]);
  });
  it("a lookup that fails is a word not understood, never an error", async () => {
    const r = await understandWith("Agdal", BASE, [], () => Promise.reject(new Error("offline")));
    expect(r.items).toEqual([]);
    expect(r.unknown.map((u) => u.text)).toEqual(["Agdal"]);
  });
});
