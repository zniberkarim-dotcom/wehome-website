/** "Ventes vérifiées" on an agent's public page (CRM ADR-044): the count of closings WeHome checked against the signed document. Nothing is shown at 0. */
export function verifiedSalesLabel(count: number | null | undefined): string | null {
  const n = Number(count ?? 0);
  if (!Number.isFinite(n) || n < 1) return null;
  return `${Math.floor(n)} ${n >= 2 ? "ventes vérifiées" : "vente vérifiée"}`;
}
