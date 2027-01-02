/**
 * "Ce prix est-il juste ?": one sentence of facts, never a verdict, and only when the CRM's public reference (GET /api/v1/reference) gives a figure we can stand behind.
 *
 * The question is asked only for an Appartement, a Studio or a Bureau that is FOR SALE, with a price and a surface. The figure is shown only when the answer has
 *   - a sale reference whose level comes from listings (basis "scraped"), not from the editorial grid,
 *   - a listing count (`sampleSize`) of at least MIN_LISTINGS and no "indicative" flag,
 *   - a confidence of "Élevée" or "Moyenne",
 *   - a date (`asOf`, an ISO date), no older than MAX_AGE_DAYS.
 * Otherwise nothing is shown, not even the question.
 *
 * NOTE: today the API sends the count but NOT the date (no `asOf` in PublicSaleReference), so the sentence stays hidden until the CRM adds it.
 * This file only reads what the API sends; it never invents a date.
 */
import type { Property } from "./data";
import { API_BASE } from "./wehome-api";

export const PRICE_CHECK_TYPES = ["Appartement", "Studio", "Bureau"] as const;
export const MIN_LISTINGS = 10;
export const MAX_AGE_DAYS = 90;

export interface ReferenceFact {
  /** MAD per m² of this home. */
  ownPerM2: number;
  /** MAD per m² of the reference level. */
  medianPerM2: number;
  /** Listings behind the level. */
  count: number;
  /** ISO date of the level. */
  asOf: string;
  quartier: string;
}

export function priceCheckEligible(p: Pick<Property, "type" | "isRental" | "price" | "surface" | "city">): boolean {
  return (
    (PRICE_CHECK_TYPES as readonly string[]).includes(p.type) &&
    !p.isRental &&
    p.price > 0 &&
    p.surface > 0 &&
    Boolean(p.city)
  );
}

export function referenceUrl(p: Pick<Property, "type" | "city" | "neighborhood" | "surface">): string {
  const q = new URLSearchParams({ city: p.city ?? "", type: p.type, surface: String(p.surface) });
  if (p.neighborhood) q.set("quartier", p.neighborhood);
  return `${API_BASE}/api/v1/reference?${q.toString()}`;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

/** What the API answered → the one sentence's facts, or null when anything is missing or not reliable. `now` is injectable for tests. */
export function readReference(json: unknown, p: Pick<Property, "type" | "isRental" | "price" | "surface" | "city" | "neighborhood">, now: Date = new Date()): ReferenceFact | null {
  if (!priceCheckEligible(p)) return null;
  const sale = (json as { sale?: Record<string, unknown> | null } | null)?.sale;
  if (!sale || typeof sale !== "object") return null;
  if (sale.basis !== "scraped") return null;
  if (sale.indicative === true) return null;
  if (sale.confidence !== "Élevée" && sale.confidence !== "Moyenne") return null;
  const count = num(sale.sampleSize);
  if (count === null || count < MIN_LISTINGS) return null;
  const median = num(sale.valuePerM2);
  if (median === null) return null;
  const asOf = typeof sale.asOf === "string" ? sale.asOf : null;
  if (!asOf) return null;
  const t = Date.parse(asOf);
  if (!Number.isFinite(t)) return null;
  const age = (now.getTime() - t) / 86_400_000;
  if (age < -1 || age > MAX_AGE_DAYS) return null;
  return {
    ownPerM2: Math.round(p.price / p.surface),
    medianPerM2: Math.round(median),
    count: Math.round(count),
    asOf,
    quartier: p.neighborhood || p.city || "",
  };
}
