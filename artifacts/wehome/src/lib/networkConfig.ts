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
  { key: "network_pro", monthlyPriceMad: 149, recommended: true, label: "Network Pro" },
  { key: "network_elite", monthlyPriceMad: 299, recommended: false, label: "Network Elite" },
];

/** Quartiers an applicant may pick inside one city. */
export const MAX_QUARTIERS_PER_CITY = 10;
/** Cities an applicant may add. */
export const MAX_CITIES = 10;

/** The lead source the CRM sees for an application. */
export const NETWORK_LEAD_SOURCE = "Website — Candidature Network";
