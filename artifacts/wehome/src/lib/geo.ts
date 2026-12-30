/**
 * Morocco places reference, as the website uses it (CRM ADR-030).
 *
 * The CRM owns the data (HCP RGPH 2024 communes + reviewed quartiers). This file only calls its
 * public routes, caches what they return and builds clean URLs. It holds no list of places.
 *
 *   GET  /api/v1/geo/places?q=&city=&transaction=&limit=    search, ranked, with listing counts
 *   GET  /api/v1/geo/places?slug=casablanca/maarif          exact lookup for a clean URL
 *   POST /api/v1/geo/flag                                   a free-text place, for review
 */
import { API_BASE } from "@/lib/wehome-api";

export interface Place {
  type: "city" | "quartier";
  /** City slug ("casablanca") or quartier slug ("maarif"), unique inside its city. */
  slug: string;
  name: string;
  name_ar: string | null;
  /** Set for a quartier: the city it belongs to. */
  city: { slug: string; name: string } | null;
  province: string | null;
  region: string | null;
  /** "Maârif, Casablanca" for a quartier, "Casablanca" for a city. */
  label: string;
  /** False while the CRM team has not reviewed the quartier yet. */
  validated: boolean;
  /** Published listings here, for the asked transaction. */
  listings: number;
  /** The spelling that matched when it is not the official name ("Casa"). */
  matched_on: string | null;
  /** Normalised spellings (see `normalizePlace`). */
  aliases: string[];
}

export type Transaction = "Vente" | "Location";

/** What a place field holds: the text the visitor sees, and the reference place when one was picked. */
export interface PlaceValue {
  text: string;
  place: Place | null;
}

export const EMPTY_PLACE: PlaceValue = { text: "", place: null };

/** "casablanca" or "casablanca/maarif": what a Place is in a URL. */
export function placeKey(p: Pick<Place, "type" | "slug" | "city">): string {
  return p.type === "quartier" && p.city ? `${p.city.slug}/${p.slug}` : p.slug;
}

/**
 * Accent and case fold, runs of non-alphanumerics become one space; Arabic keeps its letters.
 * Mirrors the CRM's `geo_normalize` closely enough to compare a listing's text with the aliases the
 * CRM returned. It is only ever used to compare, never to store.
 */
export function normalizePlace(input: string | null | undefined): string {
  const s = (input ?? "").trim();
  if (/[؀-ۿ]/.test(s)) {
    return s
      .replace(/[ً-ٟـ]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
  return s
    .replace(/[œŒ]/g, "oe")
    .replace(/[æÆ]/g, "ae")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function slugifyPlace(input: string | null | undefined): string {
  return normalizePlace(input).replace(/\s+/g, "-");
}

/** True when `text` is one of the place's spellings (or its name). */
export function placeMatchesText(place: Place, text: string | null | undefined): boolean {
  const n = normalizePlace(text);
  if (!n) return false;
  return n === normalizePlace(place.name) || place.aliases.includes(n);
}

// ── Clean URLs ───────────────────────────────────────────────────────────────

/** /acheter/casablanca/maarif, /louer/rabat, or /biens?lieu=… when no transaction is chosen. */
export function placeUrl(key: string | undefined, transaction?: Transaction): string {
  if (!key)
    return transaction === "Location" ? "/louer" : transaction === "Vente" ? "/acheter" : "/biens";
  if (transaction === "Vente") return `/acheter/${key}`;
  if (transaction === "Location") return `/louer/${key}`;
  return `/biens?lieu=${encodeURIComponent(key)}`;
}

// ── API ──────────────────────────────────────────────────────────────────────

const TTL_MS = 5 * 60_000;
const cache = new Map<string, { at: number; value: Promise<Place[]> }>();

function cached(key: string, load: () => Promise<Place[]>): Promise<Place[]> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = load().catch((err) => {
    cache.delete(key); // never keep a failure
    throw err;
  });
  cache.set(key, { at: Date.now(), value });
  return value;
}

export interface PlaceQuery {
  q?: string;
  /** Only the quartiers of this city slug. */
  city?: string;
  /** Only cities, or only quartiers. */
  kind?: "city" | "quartier";
  transaction?: Transaction;
  limit?: number;
}

export function fetchPlaces(query: PlaceQuery = {}): Promise<Place[]> {
  const p = new URLSearchParams();
  if (query.q?.trim()) p.set("q", query.q.trim().slice(0, 80));
  if (query.city) p.set("city", query.city);
  if (query.kind) p.set("kind", query.kind);
  if (query.transaction) p.set("transaction", query.transaction);
  p.set("limit", String(query.limit ?? 8));
  const qs = p.toString();
  return cached(`s:${qs}`, async () => {
    const res = await fetch(`${API_BASE}/api/v1/geo/places?${qs}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) throw new Error(`places ${res.status}`);
    return (await res.json()) as Place[];
  });
}

/** One place from a clean URL key ("casablanca" or "casablanca/maarif"), or null when unknown. */
export async function fetchPlaceByKey(
  key: string,
  transaction?: Transaction
): Promise<Place | null> {
  const p = new URLSearchParams({ slug: key });
  if (transaction) p.set("transaction", transaction);
  const qs = p.toString();
  const rows = await cached(`k:${qs}`, async () => {
    const res = await fetch(`${API_BASE}/api/v1/geo/places?${qs}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) throw new Error(`places ${res.status}`);
    return (await res.json()) as Place[];
  });
  return rows[0] ?? null;
}

/**
 * The best quartier for a short address part ("anfa"), among the candidates the CRM returned for that text.
 * An exact spelling wins (the one with the most listings if several); else a name that starts with the text, if only one does;
 * else the only candidate. Anything else is ambiguous: null, so the page says it does not know the place instead of guessing.
 */
export function pickBestPlace(candidates: Place[], query: string): Place | null {
  const q = normalizePlace(query.replace(/-/g, " "));
  if (!q || candidates.length === 0) return null;
  const exact = candidates.filter(
    (p) => (p.matched_on ? normalizePlace(p.matched_on) === q : false) || normalizePlace(p.name) === q
  );
  if (exact.length > 0) return [...exact].sort((a, b) => b.listings - a.listings)[0];
  const prefix = candidates.filter((p) => normalizePlace(p.name).startsWith(q));
  if (prefix.length === 1) return prefix[0];
  return candidates.length === 1 ? candidates[0] : null;
}

/**
 * A place from a clean URL key, also when the quartier part is only a short form: /acheter/casablanca/anfa finds
 * "anfa-anfa-superieur". The caller then replaces the address by the real one (placeKey of the result).
 */
export async function resolvePlaceKey(key: string, transaction?: Transaction): Promise<Place | null> {
  const exact = await fetchPlaceByKey(key, transaction);
  if (exact) return exact;
  const [city, quartier] = key.split("/");
  if (!city || !quartier) return null;
  const candidates = await fetchPlaces({ q: quartier.replace(/-/g, " "), city, kind: "quartier", limit: 8 });
  return pickBestPlace(candidates, quartier);
}

/**
 * Tell the CRM that a form saved a place it does not know, so a person reviews it. Fire and forget:
 * a failed flag must never fail the visitor's submission. Only a short place string is sent.
 */
export function flagFreePlaces(
  source: "publier" | "estimer" | "contact" | "agent",
  entries: { field: "city" | "quartier"; value: PlaceValue; city?: Place | null }[]
): void {
  for (const e of entries) {
    const text = e.value.text.trim();
    if (!text || e.value.place || text.length < 2) continue;
    void fetch(`${API_BASE}/api/v1/geo/flag`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        field: e.field,
        value: text.slice(0, 120),
        ...(e.field === "quartier" && e.city ? { city: e.city.slug } : {}),
        source,
      }),
      keepalive: true,
    }).catch(() => undefined);
  }
}
