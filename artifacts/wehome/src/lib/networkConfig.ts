/**
 * /network pricing and form limits: the ONE file to edit to change a price or a cap.
 * The CRM's lib/agencies/planConfig.ts holds the same plans for the product itself (limits, menu); keep the prices equal.
 */
export type NetworkTierKey = "network" | "network_pro" | "network_elite";

export interface NetworkTier {
  key: NetworkTierKey;
  /** Monthly price in MAD; 0 shows "Gratuit". */
  monthlyPriceMad: number;
  recommended: boolean;
  /** The value stored in the application. */
  label: string;
}

export const NETWORK_TIERS: readonly NetworkTier[] = [
  { key: "network", monthlyPriceMad: 0, recommended: false, label: "Network" },
  { key: "network_pro", monthlyPriceMad: 299, recommended: true, label: "Network Pro" },
  { key: "network_elite", monthlyPriceMad: 599, recommended: false, label: "Network Elite" },
];

/**
 * "Membres fondateurs": the first `founders_limit` members get `founders_discount` % off for as long as their subscription stays active
 * (not "for life"), in exchange for `founders_min_listings` active listings and their feedback for `founders_feedback_months` months.
 * No counter is shown on the page. The CRM's lib/agencies/planConfig.ts holds the same two first values.
 */
export const FOUNDERS_OFFER = {
  founders_limit: 20,
  founders_discount: 50,
  founders_min_listings: 10,
  founders_feedback_months: 3,
} as const;

/** The founders price of a regular monthly price, rounded down to a whole MAD (299 → 149, 599 → 299). */
export function foundersPrice(monthlyPriceMad: number): number {
  return Math.floor((monthlyPriceMad * (100 - FOUNDERS_OFFER.founders_discount)) / 100);
}

/** Quartiers an applicant may pick inside one city. */
export const MAX_QUARTIERS_PER_CITY = 10;
/** Cities an applicant may add. */
export const MAX_CITIES = 10;

/** The lead source the CRM sees for an application. */
export const NETWORK_LEAD_SOURCE = "Website — Candidature Network";
