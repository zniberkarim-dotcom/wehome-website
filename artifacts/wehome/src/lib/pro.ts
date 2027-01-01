/**
 * "Espace pro": the CRM is the only professional tool, wehome.ma is the public showcase.
 * Agents and agencies sign in at the CRM; the website's old /espace-agent pages redirect there.
 */
import { API_BASE } from "@/lib/wehome-api";

export const PRO_URL = API_BASE;

/** Old agent-portal URLs (any case, with or without a sub-path) that now lead to the CRM. */
export function isLegacyPortalPath(path: string): boolean {
  return /^\/espace-agent(\/|$)/i.test(path);
}

/** Where an agent joins the network: the CRM's own sign-up. The site has no sign-up of its own. */
export const CRM_SIGNUP_URL = `${PRO_URL}/inscription`;

/**
 * Where an AGENCY asks to join: the contact form, subject "Inscrire mon agence". The CRM sign-up (CRM_SIGNUP_URL) only offers the independent plans,
 * so agencies must not be sent there; the WeHome team opens their account after the request.
 */
export const AGENCY_CONTACT_URL = "/contact?sujet=agence";
