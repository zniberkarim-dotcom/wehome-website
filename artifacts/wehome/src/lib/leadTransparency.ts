/**
 * What the visitor is told, and the separate financing box (CRM ADR-043).
 * A request about a listing goes to the listing's agent AND to WeHome, who follows it: the form says so.
 * The financing box is NEVER ticked by default, is independent from the alerts box, and is recorded only after the form succeeded;
 * date and wording version are stored by the database. Change FINANCING_WORDING_VERSION whenever the sentence below changes.
 */
export const LEAD_TRANSPARENCY =
  "Vos coordonnées sont transmises à l'agent du bien et à WeHome, qui suit votre demande.";
/** Forms that are not about one listing (no agent yet): the same promise without the agent. */
export const LEAD_TRANSPARENCY_WEHOME_ONLY =
  "Vos coordonnées sont transmises à WeHome, qui suit votre demande.";
export const FINANCING_LABEL = "Je souhaite être contacté au sujet d'un financement";
export const FINANCING_WORDING_VERSION = "v1-2027-01";
export const FINANCING_SOURCES = {
  search: "Website — Recherche",
  visit: "Website — Demande de visite",
  listing: "Website WeHome",
} as const;
export type FinancingSource = (typeof FINANCING_SOURCES)[keyof typeof FINANCING_SOURCES];

/** Recorded only when the box was ticked AND there is a phone number to match the request with. */
export function shouldRecordFinancing(checked: boolean, phone: string | undefined | null): boolean {
  const digits = (phone ?? "").replace(/\D/g, "");
  return checked === true && digits.length >= 8 && digits.length <= 15;
}
