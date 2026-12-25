/**
 * Opt-in to buyer alerts. The box is NEVER ticked by default and nothing is sent without it.
 * The wording and its version are stored with the consent (date and source are added by the database).
 * Change WORDING_VERSION whenever the sentence below changes. Same values as the CRM's lib/alerts/buyerAlertsConfig.ts.
 */
export const BUYER_ALERT_LABEL =
  "Recevoir par e-mail les nouveaux biens qui correspondent à ma recherche";
/** Shown under the box: the consent only counts after the click in the confirmation e-mail (double opt-in, CRM ADR-042). */
export const BUYER_ALERT_CONFIRM_NOTE =
  "Un e-mail de confirmation vous sera envoyé : vous ne recevrez ces alertes qu'après avoir cliqué sur le lien qu'il contient.";
export const BUYER_ALERT_WORDING_VERSION = "v2-2027-01";
export const BUYER_ALERT_SOURCES = {
  search: "Website — Recherche",
  visit: "Website — Demande de visite",
} as const;
export type BuyerAlertSource = (typeof BUYER_ALERT_SOURCES)[keyof typeof BUYER_ALERT_SOURCES];

/** Consent is recorded only when the box was ticked AND there is an address to write to. */
export function shouldRecordConsent(checked: boolean, email: string | undefined | null): boolean {
  return checked === true && /^\S+@\S+\.\S+$/.test((email ?? "").trim());
}
