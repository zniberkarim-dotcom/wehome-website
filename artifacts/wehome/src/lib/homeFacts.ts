import type { Property } from "./data";
import { formatMAD } from "./utils";

type T = (key: string, opts?: Record<string, unknown>) => string;

/** "45 000 MAD/mois" for a rent, "2 500 000 MAD" for a sale, "Prix sur demande" when there is no price. */
export function priceText(p: Pick<Property, "price" | "isRental">, t: T): string {
  if (!(p.price > 0)) return t("home.price_on_request");
  return `${formatMAD(p.price)}${p.isRental ? t("card.per_month") : ""}`;
}

/**
 * Two lines of facts about a home, nothing else.
 *   1: bedrooms · bathrooms · surface       (each one only when it is known)
 *   2: furnished · floor · reference        (each one only when it is known)
 */
export function factLines(p: Pick<Property, "beds" | "baths" | "surface" | "furnished" | "floor" | "reference">, t: T): [string, string] {
  const line1 = [
    p.beds ? t("one.bedrooms", { count: p.beds }) : "",
    p.baths ? t("one.bathrooms", { count: p.baths }) : "",
    p.surface > 0 ? `${p.surface.toLocaleString("fr-FR")} m²` : "",
  ].filter(Boolean);
  const line2 = [
    p.furnished ? t("one.furnished") : "",
    p.floor && /\d/.test(p.floor) ? t("one.floor", { floor: p.floor }) : "",
    p.reference ? t("one.reference", { ref: p.reference }) : "",
  ].filter(Boolean);
  return [line1.join(" · "), line2.join(" · ")];
}

/** The 0-based index shown, from the 1-based `n` of the address: clamped to the list. */
export function indexFromParam(n: number | undefined, total: number): number {
  if (total <= 0) return 0;
  return Math.min(Math.max((n ?? 1) - 1, 0), total - 1);
}
