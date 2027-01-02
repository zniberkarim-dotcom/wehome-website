/**
 * The search in plain words: "villa à Bouskoura, 4 chambres, moins de 17 millions" → what was understood.
 *
 * One pure function, no network, no AI. It reads French and English. It knows:
 *   sale or rent · types · one or several places (the CRM geo reference and its aliases, given by the caller) · bedrooms · surface ·
 *   budget ("17 millions", "1,8 M", "12 MDH", "6000 dh") · furnished · pool, garden, terrace, sea view.
 *
 * It returns the items it understood, each with the words it came from (so the field can drop them when the visitor removes the item),
 * and the words it did not understand. It never guesses silently: a budget with no "sale" or "rent" word is placed by its size,
 * and the item says so (`inferred`), so the visitor can remove it.
 */
import { normalizePlace, placeKey, type Place } from "./geo";
import type { FilterParams } from "./data";
import { landFiltersToQuery } from "./landSearch";
import { isLandType } from "./land";

export type Span = [number, number];

export type PlainItem =
  | { id: string; kind: "transaction"; value: "Vente" | "Location"; inferred?: boolean; span?: Span }
  | { id: string; kind: "type"; value: string; span: Span }
  | { id: string; kind: "place"; place: Place; span: Span }
  | { id: string; kind: "bedrooms"; min: number; max: number; open: boolean; span: Span }
  | { id: string; kind: "surface"; min?: number; max?: number; span: Span }
  | { id: string; kind: "budget"; min?: number; max?: number; span: Span }
  | { id: string; kind: "furnished"; span: Span }
  | { id: string; kind: "feature"; value: "Piscine" | "Jardin" | "Terrasse" | "Vue mer"; span: Span };

export interface PlainUnknown {
  text: string;
  span: Span;
}

export interface PlainResult {
  items: PlainItem[];
  unknown: PlainUnknown[];
  /** Sale or rent, when the words or the size of the budget say it. */
  transaction?: "Vente" | "Location";
}

/** Below this, a budget with no "sale" or "rent" word is a monthly rent; from this, a price. */
export const RENT_CEILING = 150_000;

// ── Normalising, keeping every position ─────────────────────────────────────────────────────────────────────────────

/** Lower case without accents, ONE character for each character of the input, so a position in the result is a position in the input. */
export function fold(text: string): string {
  let out = "";
  for (const ch of text) {
    // a character outside the basic plane would break the 1:1 rule; treat it as a space
    if (ch.length !== 1) {
      out += " ".repeat(ch.length);
      continue;
    }
    const lower = ch.toLowerCase();
    if (lower === "’" || lower === "‘" || lower === "´" || lower === "`") {
      out += "'";
      continue;
    }
    if (lower === "œ") {
      out += "o";
      continue;
    }
    if (lower === "æ") {
      out += "a";
      continue;
    }
    if (lower === " " || lower === " ") {
      out += " ";
      continue;
    }
    const base = lower.normalize("NFD").replace(/[̀-ͯ]/g, "");
    out += base.length === 1 ? base : base.length > 1 ? base[0] : " ";
  }
  return out;
}

interface Token {
  text: string;
  span: Span;
}

function tokens(norm: string): Token[] {
  const out: Token[] = [];
  for (const m of norm.matchAll(/[a-z0-9؀-ۿ]+/g)) out.push({ text: m[0], span: [m.index!, m.index! + m[0].length] });
  return out;
}

const STOP = new Set(
  (
    "a au aux de des du d l la le les un une en et ou pour dans sur avec je j cherche chercher recherche rechercher veux voudrais souhaite souhaiterais aimerais trouver " +
    "bien logement vers pres proche environ autour ma mon mes ce cette il y qui que s il svp plait merci bonjour salut " +
    "i want looking look for an the in at near around with to of and or my find need me is on please hello hi"
  ).split(" ")
);

// ── Numbers and amounts ─────────────────────────────────────────────────────────────────────────────────────────────

const NUMBER = String.raw`\d{1,3}(?:[ .]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?`;
const UNIT = String.raw`milliards?|millions?|mdh|mmad|m(?![a-z0-9²])|k(?![a-z0-9])|mille|dhs?|mad|dirhams?`;
const AMOUNT = String.raw`(${NUMBER})\s*(${UNIT})?`;

const MAX_WORDS = String.raw`(?:moins d[e']\s*|moins\s+de\s+|max(?:imum)?\s*(?:de\s+)?|jusqu'?a\s+|jusque\s+|au plus\s+|under\s+|below\s+|up to\s+|less than\s+|at most\s+|<\s*)`;
const MIN_WORDS = String.raw`(?:plus d[e']\s*|plus\s+de\s+|au moins\s+|min(?:imum)?\s*(?:de\s+)?|a partir d[e']\s*|a partir\s+de\s+|des\s+|over\s+|above\s+|more than\s+|at least\s+|from\s+|>\s*)`;
const BUDGET_WORDS = String.raw`(?:budget\s*(?:de\s+|of\s+|:)?\s*|prix\s*(?:de\s+|of\s+|:)?\s*|loyer\s*(?:de\s+|of\s+|:)?\s*)`;

/** "1 800 000" → 1800000, "1,8" → 1.8, "1.800.000" → 1800000, "1.800" with a unit of millions → 1.8. */
export function parseNumber(raw: string, unitIsMillions = false): number {
  const s = raw.trim();
  const groups = /^\d{1,3}(?:[ .]\d{3})+(?:,\d+)?$/.test(s);
  if (groups) {
    // "1.800" (one dot, three digits) next to "M" is 1.8; with spaces or several groups it is a thousands separator
    if (unitIsMillions && /^\d{1,3}\.\d{3}$/.test(s)) return Number(s.replace(".", "."));
    return Number(s.replace(/[ .]/g, "").replace(",", "."));
  }
  return Number(s.replace(",", "."));
}

function unitFactor(unit: string | undefined): number | null {
  if (!unit) return 1;
  if (/^milliards?$/.test(unit)) return 1e9;
  if (/^(millions?|mdh|mmad|m)$/.test(unit)) return 1e6;
  if (/^(k|mille)$/.test(unit)) return 1e3;
  return 1;
}

function amountValue(num: string, unit: string | undefined): number | null {
  const f = unitFactor(unit);
  if (f === null) return null;
  const v = parseNumber(num, f === 1e6 || f === 1e9) * f;
  return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
}

// ── Words → meaning ─────────────────────────────────────────────────────────────────────────────────────────────────

const TYPE_WORDS: { type: string; re: RegExp }[] = [
  { type: "Rez de jardin", re: /\b(?:rez[ -]de[ -]jardin|rdj|garden floor)\b/g },
  { type: "Penthouse", re: /\bpenthouses?\b/g },
  { type: "Triplex", re: /\btriplex\b/g },
  { type: "Duplex", re: /\bduplex\b/g },
  { type: "Studio", re: /\bstudios?\b/g },
  { type: "Villa", re: /\bvillas?\b/g },
  { type: "Appartement", re: /\b(?:appartements?|apparts?|appt|apartments?|flats?)\b/g },
  { type: "Bureau", re: /\b(?:bureaux|bureau|offices?)\b/g },
  { type: "Commerce", re: /\b(?:locaux commerciaux|local commercial|commerces?|boutiques?|magasins?|shops?|retail)\b/g },
  { type: "Terrain", re: /\b(?:terrains?|land|plots?)\b/g },
];

const FEATURE_WORDS: { value: "Piscine" | "Jardin" | "Terrasse" | "Vue mer"; re: RegExp }[] = [
  { value: "Vue mer", re: /\b(?:vue (?:sur )?(?:la |l')?(?:mer|ocean)|sea view|ocean view)\b/g },
  { value: "Piscine", re: /\b(?:piscine|swimming pool|pool)\b/g },
  { value: "Jardin", re: /\b(?:jardin|garden)\b/g },
  { value: "Terrasse", re: /\b(?:terrasse|terrace|rooftop)\b/g },
];

const SALE_RE = /\b(?:a vendre|vendre|vente|acheter|achat|acquerir|for sale|on sale|to buy|buy|purchase)\b/g; // a bare "sale" is not read: it is also the city Salé
const RENT_RE = /\b(?:a louer|louer|location|locations|for rent|to rent|rental|rent|lease)\b/g;
const FURNISHED_RE = /\b(?:meuble(?:e|s|es)?|furnished)\b/g;
const NOT_FURNISHED_RE = /\b(?:non meuble(?:e|s|es)?|pas meuble(?:e|s|es)?|sans meubles?|unfurnished|not furnished)\b/g;

const NUMBER_WORDS: Record<string, number> = {
  un: 1, une: 1, one: 1, deux: 2, two: 2, trois: 3, three: 3, quatre: 4, four: 4, cinq: 5, five: 5, six: 6,
};
const COUNT = String.raw`(\d{1,2}|un|une|one|deux|two|trois|three|quatre|four|cinq|five|six)`;
const BED_UNIT = String.raw`(?:chambres?|chbr|chb|ch|bedrooms?|beds?|br)\b`;

function countValue(raw: string): number {
  return NUMBER_WORDS[raw] ?? Number(raw);
}

// ── The parser ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Spelling → places of the reference, the most specific first. */
function placeIndex(places: Place[]): Map<string, { place: Place; exact: boolean }[]> {
  const idx = new Map<string, { place: Place; exact: boolean }[]>();
  const add = (phrase: string, place: Place, exact: boolean) => {
    if (!phrase) return;
    const list = idx.get(phrase) ?? [];
    if (!list.some((e) => e.place === place)) list.push({ place, exact });
    idx.set(phrase, list);
  };
  for (const p of places) {
    add(normalizePlace(p.name), p, true);
    for (const a of p.aliases) add(a, p, false);
  }
  return idx;
}

function bestPlace(cands: { place: Place; exact: boolean }[]): Place {
  return [...cands].sort(
    (a, b) =>
      Number(b.exact) - Number(a.exact) ||
      b.place.listings - a.place.listings ||
      Number(b.place.type === "quartier") - Number(a.place.type === "quartier")
  )[0].place;
}

export interface PlainOptions {
  /** Item ids the visitor removed that have no words to cut (an inferred sale or rent). */
  dismissed?: readonly string[];
}

export function parsePlainSearch(text: string, places: Place[] = [], opts: PlainOptions = {}): PlainResult {
  const norm = fold(text);
  const used = new Array<boolean>(norm.length).fill(false);
  const items: PlainItem[] = [];
  const free = (s: number, e: number) => {
    for (let i = s; i < e; i++) if (used[i]) return false;
    return true;
  };
  const take = (s: number, e: number) => {
    for (let i = s; i < e; i++) used[i] = true;
  };
  const textOf = (s: number, e: number) => text.slice(s, e).trim();

  // Words that read "not furnished" are kept apart: the site cannot filter on them, so they are reported as not understood, and "meublé" inside them is not read.
  const unknownPhrases: PlainUnknown[] = [];
  for (const m of norm.matchAll(NOT_FURNISHED_RE)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!free(s, e)) continue;
    take(s, e);
    unknownPhrases.push({ text: textOf(s, e), span: [s, e] });
  }

  // 1. Surface: "120 m2", "plus de 100 m²", "au moins 80 m2", "moins de 60 m²"
  const surfaceRe = new RegExp(String.raw`(${MAX_WORDS}|${MIN_WORDS})?(${NUMBER})\s*(?:m2|m²|m\^2|sqm|sq\.? ?m|metres? carres?|metre carre)(?![a-z0-9])`, "g");
  for (const m of norm.matchAll(surfaceRe)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!free(s, e)) continue;
    const v = parseNumber(m[2]);
    if (!Number.isFinite(v) || v <= 0) continue;
    const cmp = m[1] ?? "";
    const isMax = new RegExp(`^${MAX_WORDS}$`).test(cmp);
    take(s, e);
    items.push({ id: `surface:${s}`, kind: "surface", ...(isMax ? { max: Math.round(v) } : { min: Math.round(v) }), span: [s, e] });
  }

  // 2. Bedrooms: "4 chambres", "3 ou 4 chambres", "3 à 5 chambres", "4 chambres et plus", "at least 3 bedrooms"
  const bedRe = new RegExp(
    String.raw`(${MAX_WORDS}|${MIN_WORDS})?${COUNT}\s*(?:(?:ou|or|a|to|et|and|-)\s*${COUNT}\s*)?(\+)?\s*${BED_UNIT}(\s*(?:et plus|ou plus|and more|or more|and above|\+))?`,
    "g"
  );
  for (const m of norm.matchAll(bedRe)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!free(s, e)) continue;
    const a = countValue(m[2]);
    const b = m[3] ? countValue(m[3]) : undefined;
    if (!Number.isFinite(a) || a < 1 || a > 20 || (b !== undefined && (!Number.isFinite(b) || b < a || b > 20))) continue;
    const cmp = m[1] ?? "";
    const isMax = cmp !== "" && new RegExp(`^${MAX_WORDS}$`).test(cmp);
    const isMin = cmp !== "" && !isMax;
    const plus = Boolean(m[4]) || Boolean(m[5]) || isMin;
    take(s, e);
    items.push({
      id: `bedrooms:${s}`,
      kind: "bedrooms",
      min: isMax ? 1 : a,
      max: isMax ? a : (b ?? a),
      open: plus && !isMax,
      span: [s, e],
    });
  }

  // 3. Budget: "entre 2 et 3 millions", "moins de 17 millions", "1,8 M", "12 MDH", "6000 dh", "budget 2M"
  const rangeRe = new RegExp(String.raw`(?:entre|between|de|from)\s+${AMOUNT}\s*(?:et|and|a|to|-)\s*${AMOUNT}(?![a-z0-9²])`, "g");
  for (const m of norm.matchAll(rangeRe)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!free(s, e)) continue;
    const unitB = m[4];
    const unitA = m[2] ?? unitB;
    if (!unitB && !unitA) continue; // "de 3 à 5" alone is not money
    const lo = amountValue(m[1], unitA);
    const hi = amountValue(m[3], unitB);
    if (lo === null || hi === null || hi < lo) continue;
    take(s, e);
    items.push({ id: `budget:${s}`, kind: "budget", min: lo, max: hi, span: [s, e] });
  }
  const budgetRe = new RegExp(String.raw`(${MAX_WORDS}|${MIN_WORDS})?(${BUDGET_WORDS})?${AMOUNT}(?![a-z0-9²])`, "g");
  for (const m of norm.matchAll(budgetRe)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!free(s, e)) continue;
    const unit = m[4];
    const word = m[2];
    // A number with no unit is money only after "budget", "prix" or "loyer"; "4" alone is not.
    if (!unit && !word) continue;
    const v = amountValue(m[3], unit);
    if (v === null) continue;
    const cmp = m[1] ?? "";
    const isMin = cmp !== "" && !new RegExp(`^${MAX_WORDS}$`).test(cmp);
    take(s, e);
    items.push({ id: `budget:${s}`, kind: "budget", ...(isMin ? { min: v } : { max: v }), span: [s, e] });
  }

  // 4. Sale or rent
  let stated: "Vente" | "Location" | undefined;
  for (const [re, value] of [
    [SALE_RE, "Vente"],
    [RENT_RE, "Location"],
  ] as const) {
    for (const m of norm.matchAll(re)) {
      const s = m.index!;
      const e = s + m[0].length;
      if (!free(s, e)) continue;
      take(s, e);
      if (!stated) {
        stated = value;
        items.push({ id: `transaction:${s}`, kind: "transaction", value, span: [s, e] });
      }
    }
  }

  // 5. Types, features, furnished
  for (const { type, re } of TYPE_WORDS) {
    for (const m of norm.matchAll(re)) {
      const s = m.index!;
      const e = s + m[0].length;
      if (!free(s, e)) continue;
      take(s, e);
      if (!items.some((i) => i.kind === "type" && i.value === type)) items.push({ id: `type:${type}`, kind: "type", value: type, span: [s, e] });
    }
  }
  for (const { value, re } of FEATURE_WORDS) {
    for (const m of norm.matchAll(re)) {
      const s = m.index!;
      const e = s + m[0].length;
      if (!free(s, e)) continue;
      take(s, e);
      if (!items.some((i) => i.kind === "feature" && i.value === value)) items.push({ id: `feature:${value}`, kind: "feature", value, span: [s, e] });
    }
  }
  for (const m of norm.matchAll(FURNISHED_RE)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!free(s, e)) continue;
    take(s, e);
    if (!items.some((i) => i.kind === "furnished")) items.push({ id: "furnished", kind: "furnished", span: [s, e] });
  }

  // 6. Places: the longest spelling of the reference first, over the words still free
  if (places.length > 0) {
    const idx = placeIndex(places);
    const words = tokens(norm);
    for (let n = Math.min(5, words.length); n >= 1; n--) {
      for (let i = 0; i + n <= words.length; i++) {
        const slice = words.slice(i, i + n);
        const s = slice[0].span[0];
        const e = slice[n - 1].span[1];
        if (!free(s, e)) continue;
        const phrase = slice.map((w) => w.text).join(" ");
        const found = idx.get(phrase);
        if (!found) continue;
        // a one-letter or stop word is never a place by itself
        if (n === 1 && (phrase.length < 3 || STOP.has(phrase))) continue;
        const place = bestPlace(found);
        if (items.some((it) => it.kind === "place" && placeKey(it.place) === placeKey(place))) {
          take(s, e);
          continue;
        }
        take(s, e);
        items.push({ id: `place:${placeKey(place)}`, kind: "place", place, span: [s, e] });
      }
    }
  }

  // 7. What is left: connectors are dropped, the rest is reported
  const unknown: PlainUnknown[] = [...unknownPhrases];
  const rest = tokens(norm).filter((w) => free(w.span[0], w.span[1]) && !STOP.has(w.text));
  for (const w of rest) {
    // "a" / "d" / "l" pieces of an apostrophe ("l'appartement") are connectors, not words
    if (w.text.length === 1 && !/\d/.test(w.text)) continue;
    unknown.push({ text: textOf(w.span[0], w.span[1]), span: w.span });
  }
  unknown.sort((a, b) => a.span[0] - b.span[0]);

  // 8. Sale or rent from the size of the budget, when no word says it
  let transaction = stated;
  const dismissed = new Set(opts.dismissed ?? []);
  if (!transaction) {
    const b = items.find((i): i is Extract<PlainItem, { kind: "budget" }> => i.kind === "budget");
    const amount = b ? (b.max ?? b.min) : undefined;
    if (amount !== undefined && !dismissed.has("transaction:inferred")) {
      transaction = amount < RENT_CEILING ? "Location" : "Vente";
      items.unshift({ id: "transaction:inferred", kind: "transaction", value: transaction, inferred: true });
    }
  }
  if (transaction && stated === undefined && dismissed.has("transaction:inferred")) transaction = undefined;

  // an item the visitor dismissed by id is gone
  const kept = items.filter((i) => !dismissed.has(i.id));
  kept.sort((a, b) => (("span" in a && a.span ? a.span[0] : -1) - ("span" in b && b.span ? b.span[0] : -1)));
  return { items: kept, unknown, transaction };
}

/** The text without the words of one item (and the separator left behind). */
export function removeSpan(text: string, span: Span): string {
  const before = text.slice(0, span[0]).replace(/[\s,;]+$/, "");
  const after = text.slice(span[1]).replace(/^[\s,;]+/, "");
  return before && after ? `${before}, ${after}` : `${before}${after}`;
}

// ── From what was understood to a search ────────────────────────────────────────────────────────────────────────────

export interface PlainCriteria {
  transaction?: "Vente" | "Location";
  types: string[];
  placeKeys: string[];
  /** The cities of the places (for the plots page, which filters on a city name). */
  cityNames: string[];
  chambres?: number[];
  surfaceMin?: number;
  surfaceMax?: number;
  prixMin?: number;
  prixMax?: number;
  furnished?: true;
  features: string[];
}

export function criteriaOf(result: PlainResult): PlainCriteria {
  const c: PlainCriteria = { transaction: result.transaction, types: [], placeKeys: [], cityNames: [], features: [] };
  for (const i of result.items) {
    if (i.kind === "type") c.types.push(i.value);
    else if (i.kind === "place") {
      c.placeKeys.push(placeKey(i.place));
      c.cityNames.push(i.place.type === "city" ? i.place.name : (i.place.city?.name ?? i.place.name));
    } else if (i.kind === "bedrooms") {
      const out = new Set(c.chambres ?? []);
      const top = i.open ? 5 : Math.min(i.max, 5);
      for (let n = Math.min(i.min, 5); n <= top; n++) out.add(n);
      c.chambres = [...out].sort((a, b) => a - b);
    } else if (i.kind === "surface") {
      if (i.min !== undefined) c.surfaceMin = i.min;
      if (i.max !== undefined) c.surfaceMax = i.max;
    } else if (i.kind === "budget") {
      if (i.min !== undefined) c.prixMin = i.min;
      if (i.max !== undefined) c.prixMax = i.max;
    } else if (i.kind === "furnished") c.furnished = true;
    else if (i.kind === "feature") c.features.push(i.value);
  }
  return c;
}

export function toFilterParams(c: PlainCriteria, extra: Partial<FilterParams> = {}): FilterParams {
  const single = c.placeKeys.length === 1;
  return {
    transaction: c.transaction,
    types: c.types.length ? c.types : undefined,
    place: single ? c.placeKeys[0] : undefined,
    places: c.placeKeys.length > 1 ? c.placeKeys : undefined,
    prix_min: c.prixMin,
    prix_max: c.prixMax,
    surface_min: c.surfaceMin,
    surface_max: c.surfaceMax,
    chambres: c.chambres,
    is_furnished: c.furnished,
    features: c.features.length ? c.features : undefined,
    ...extra,
  };
}

/** Nothing understood: the field stays where it is. */
export function isEmptySearch(c: PlainCriteria): boolean {
  return (
    !c.transaction &&
    c.types.length === 0 &&
    c.placeKeys.length === 0 &&
    !c.chambres &&
    c.surfaceMin === undefined &&
    c.surfaceMax === undefined &&
    c.prixMin === undefined &&
    c.prixMax === undefined &&
    !c.furnished &&
    c.features.length === 0
  );
}

/** Only plots: they have their own page and their own filters (ADR-049), never mixed with homes. */
export function isLandOnly(c: PlainCriteria): boolean {
  return c.types.length > 0 && c.types.every((t) => isLandType(t));
}

/** The address a search opens: the results, one home at a time (`vue=un`), or the plots page. `buildUrl` is buildSearchUrl, given by the caller to keep this file free of the data layer. */
export function resultsAddress(c: PlainCriteria, buildUrl: (p: FilterParams) => string): string {
  if (isLandOnly(c)) {
    const q = landFiltersToQuery({
      city: c.cityNames[0],
      surfaceMin: c.surfaceMin,
      surfaceMax: c.surfaceMax,
      priceMin: c.prixMin,
      priceMax: c.prixMax,
    });
    return q ? `/terrains?${q}` : "/terrains";
  }
  return buildUrl(toFilterParams(c, { vue: "un" }));
}
