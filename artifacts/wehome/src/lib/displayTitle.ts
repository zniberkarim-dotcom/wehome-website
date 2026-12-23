/**
 * The title shown for a listing: its own title, else "<type> à <quartier>, <ville>" with whatever parts exist.
 * Display only: nothing is written back to the database. The CRM (lib/pro/portal.ts displayTitle) applies the same rule,
 * so an agent and a visitor see the same name for the same listing.
 */
const clean = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim();

export function displayTitle(p: {
  title?: string | null;
  type?: string | null;
  neighborhood?: string | null;
  city?: string | null;
}): string {
  const own = clean(p.title);
  if (own) return own;
  const type = clean(p.type) || "Bien";
  const where = [clean(p.neighborhood), clean(p.city)]
    .filter((x, i, a) => x && a.indexOf(x) === i)
    .join(", ");
  return where ? `${type} à ${where}` : type;
}
