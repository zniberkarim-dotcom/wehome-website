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
