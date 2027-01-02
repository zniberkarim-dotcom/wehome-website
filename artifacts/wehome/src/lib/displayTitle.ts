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

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * The quartier as a caption: "Marina Casa" in Casablanca reads "Marina". The short name of the city, or the city itself, at the end of the
 * quartier is dropped when something else remains; anything else is left as it is. Display only.
 */
export function placeCaption(neighborhood: string | null | undefined, city: string | null | undefined): string {
  const n = clean(neighborhood);
  const c = clean(city);
  if (!n) return "";
  const words = n.split(" ");
  if (words.length < 2) return n;
  const last = fold(words[words.length - 1]);
  const isCity = c !== "" && last === fold(c);
  const isShortCasa = last === "casa" && fold(c) === "casablanca";
  return isCity || isShortCasa ? words.slice(0, -1).join(" ") : n;
}
