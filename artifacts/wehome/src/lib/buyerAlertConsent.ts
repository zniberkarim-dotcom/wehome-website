/**
 * Opt-in to buyer alerts. The box is NEVER ticked by default and nothing is sent without it.
 * The wording and its version are stored with the consent (date and source are added by the database).
 * Change WORDING_VERSION whenever the sentence below changes. Same values as the CRM's lib/alerts/buyerAlertsConfig.ts.
 */
export const BUYER_ALERT_LABEL =
  "Recevoir par e-mail les nouveaux biens qui correspondent à ma recherche";
export const BUYER_ALERT_WORDING_VERSION = "v1-2026-12";
export const BUYER_ALERT_SOURCES = {
  search: "Website — Recherche",
  visit: "Website — Demande de visite",
} as const;
export type BuyerAlertSource = (typeof BUYER_ALERT_SOURCES)[keyof typeof BUYER_ALERT_SOURCES];

/** Consent is recorded only when the box was ticked AND there is an address to write to. */
export function shouldRecordConsent(checked: boolean, email: string | undefined | null): boolean {
  return checked === true && /^\S+@\S+\.\S+$/.test((email ?? "").trim());
}
