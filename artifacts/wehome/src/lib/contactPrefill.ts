import { useEffect } from "react";
import { fetchPlaceByKey, type PlaceValue } from "@/lib/geo";

/**
 * "Prévenez-moi": a search page with no result links to /contact?sujet=acheter&ville=casablanca/maarif, and the contact page opens on the
 * search form with that subject and place already chosen. Nothing is sent until the visitor submits the form.
 */
export type SearchSubject = "Acheter un bien" | "Louer un bien";

/** The link a search with no result offers. `transaction` is the page's filter ("Location" → rent, anything else → buy). */
export function notifyMeUrl(transaction: string | undefined, placeKey: string | undefined): string {
  const q = new URLSearchParams({ sujet: transaction === "Location" ? "louer" : "acheter" });
  if (placeKey) q.set("ville", placeKey);
  return `/contact?${q.toString()}`;
}

/** The subject asked for in the address (`?sujet=acheter|louer`), or undefined. */
export function prefillSubject(search: string): SearchSubject | undefined {
  const v = new URLSearchParams(search).get("sujet");
  return v === "acheter" ? "Acheter un bien" : v === "louer" ? "Louer un bien" : undefined;
}

/** The place key asked for in the address (`?ville=casablanca/maarif`): letters, digits and dashes only. */
export function prefillPlaceKey(search: string): string | undefined {
  const v = new URLSearchParams(search).get("ville")?.trim().toLowerCase();
  return v && /^[a-z0-9-]+(\/[a-z0-9-]+)?$/.test(v) ? v : undefined;
}

/** Fills the place field once, when the address names a known place. */
export function usePrefillPlace(setPlace: (v: PlaceValue) => void): void {
  useEffect(() => {
    const key = prefillPlaceKey(window.location.search);
    if (!key) return;
    let cancelled = false;
    void fetchPlaceByKey(key).then(
      (p) => {
        if (p && !cancelled) setPlace({ text: p.label, place: p });
      },
      () => undefined
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on arrival
  }, []);
}
