import type { Property } from "./data";
import { isLandLegal, isLandUse, parseDecimal, pricePerM2 } from "./land";

/** What the /terrains page filters on. Every field is optional; an absent one filters nothing. */
export interface LandFilters {
  city?: string;
  use?: string;
  titledOnly?: boolean;
  surfaceMin?: number;
  surfaceMax?: number;
  priceMin?: number;
  priceMax?: number;
  perM2Min?: number;
  perM2Max?: number;
  sort?: "recent" | "prix_asc" | "prix_desc" | "surface" | "m2_asc";
}

const SORTS = ["recent", "prix_asc", "prix_desc", "surface", "m2_asc"] as const;

const num = (v: string | null): number | undefined => {
  const n = v === null ? null : parseDecimal(v);
  return n === null ? undefined : n;
};

/** The address query (?ville=Casablanca&usage=villa&titre=1&surface_min=…) → filters. Unknown values are ignored, never trusted. */
export function parseLandFilters(search: string): LandFilters {
  const p = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const use = p.get("usage") ?? "";
  const sort = p.get("tri") ?? "";
  return {
    city: p.get("ville")?.trim() || undefined,
    use: isLandUse(use) ? use : undefined,
    titledOnly: p.get("titre") === "1" || undefined,
    surfaceMin: num(p.get("surface_min")),
    surfaceMax: num(p.get("surface_max")),
    priceMin: num(p.get("prix_min")),
    priceMax: num(p.get("prix_max")),
    perM2Min: num(p.get("m2_min")),
    perM2Max: num(p.get("m2_max")),
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as LandFilters["sort"]) : undefined,
  };
}

/** Filters → the address query, without the leading "?". Empty when nothing is filtered. */
export function landFiltersToQuery(f: LandFilters): string {
  const q = new URLSearchParams();
  if (f.city) q.set("ville", f.city);
  if (f.use && isLandUse(f.use)) q.set("usage", f.use);
  if (f.titledOnly) q.set("titre", "1");
  const set = (k: string, v: number | undefined) => v !== undefined && q.set(k, String(v));
  set("surface_min", f.surfaceMin);
  set("surface_max", f.surfaceMax);
  set("prix_min", f.priceMin);
  set("prix_max", f.priceMax);
  set("m2_min", f.perM2Min);
  set("m2_max", f.perM2Max);
  if (f.sort && f.sort !== "recent") q.set("tri", f.sort);
  return q.toString();
}

const fold = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Does the plot pass every filter? A plot with an unknown surface or price never passes a range on it. */
export function landMatches(p: Property, f: LandFilters): boolean {
  if (f.city && fold(p.city) !== fold(f.city)) return false;
  if (f.use && p.land?.use !== f.use) return false;
  if (f.titledOnly && !(isLandLegal(p.land?.legalStatus) && p.land?.legalStatus === "titre")) return false;
  const inRange = (v: number | null, min?: number, max?: number) => {
    if (min === undefined && max === undefined) return true;
    if (v === null || v <= 0) return false;
    return (min === undefined || v >= min) && (max === undefined || v <= max);
  };
  if (!inRange(p.surface > 0 ? p.surface : null, f.surfaceMin, f.surfaceMax)) return false;
  if (!inRange(p.price > 0 ? p.price : null, f.priceMin, f.priceMax)) return false;
  if (!inRange(pricePerM2(p.price, p.surface), f.perM2Min, f.perM2Max)) return false;
  return true;
}

/** The plots that pass, in the order asked for (the API order is kept for "recent"; an unknown figure goes last). */
export function filterLand(all: Property[], f: LandFilters): Property[] {
  const out = all.filter((p) => landMatches(p, f));
  const key = (p: Property): number | null => {
    switch (f.sort) {
      case "prix_asc":
      case "prix_desc":
        return p.price > 0 ? p.price : null;
      case "surface":
        return p.surface > 0 ? p.surface : null;
      case "m2_asc":
        return pricePerM2(p.price, p.surface);
      default:
        return null;
    }
  };
  if (!f.sort || f.sort === "recent") return out;
  const dir = f.sort === "prix_desc" || f.sort === "surface" ? -1 : 1;
  return [...out].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka === null && kb === null) return 0;
    if (ka === null) return 1;
    if (kb === null) return -1;
    return (ka - kb) * dir;
  });
}

/** The cities that have at least one plot, sorted, for the city filter. */
export function landCities(all: Property[]): string[] {
  return [...new Set(all.map((p) => (p.city ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
}
