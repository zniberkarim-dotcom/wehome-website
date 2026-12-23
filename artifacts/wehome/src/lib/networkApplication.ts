/**
 * The /network application: the zones the agent works in, and the lead that reaches the CRM.
 * An application is a lead (no account is created); the CRM's usual new-lead alert fires on insert.
 */
import {
  MAX_CITIES,
  MAX_QUARTIERS_PER_CITY,
  NETWORK_LEAD_SOURCE,
  NETWORK_TIERS,
} from "./networkConfig";

export interface ZoneRef {
  slug: string;
  name: string;
}
/** One city and the quartiers picked in it (from the places reference; nothing typed freely). */
export interface Zone {
  city: ZoneRef;
  quartiers: ZoneRef[];
}

export function addCity(zones: Zone[], city: ZoneRef): Zone[] {
  if (zones.some((z) => z.city.slug === city.slug) || zones.length >= MAX_CITIES) return zones;
  return [...zones, { city, quartiers: [] }];
}

export function removeCity(zones: Zone[], citySlug: string): Zone[] {
  return zones.filter((z) => z.city.slug !== citySlug);
}

/** Adds the quartier when absent (up to the cap), removes it when present. */
export function toggleQuartier(zones: Zone[], citySlug: string, q: ZoneRef): Zone[] {
  return zones.map((z) => {
    if (z.city.slug !== citySlug) return z;
    if (z.quartiers.some((x) => x.slug === q.slug))
      return { ...z, quartiers: z.quartiers.filter((x) => x.slug !== q.slug) };
    if (z.quartiers.length >= MAX_QUARTIERS_PER_CITY) return z;
    return { ...z, quartiers: [...z.quartiers, q] };
  });
}

/** "Casablanca (Maârif, Racine) ; Rabat" */
export function formatZones(zones: Zone[]): string {
  if (zones.length === 0) return "—";
  return zones
    .map((z) =>
      z.quartiers.length
        ? `${z.city.name} (${z.quartiers.map((q) => q.name).join(", ")})`
        : z.city.name
    )
    .join(" ; ");
}

export interface NetworkApplication {
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  profile_type: string;
  zones: Zone[];
  plan_wanted: string;
  property_count: string;
  message?: string;
}

/** A plan key from the form → the label stored; anything unknown is the free tier. */
export function planLabel(key: string): string {
  return (NETWORK_TIERS.find((t) => t.key === key) ?? NETWORK_TIERS[0]).label;
}

/**
 * The `leads` row. Only columns the public form may write: name, phone, email, notes, source, status, created_at
 * (the table grants nothing else to visitors).
 */
export function buildNetworkLead(data: NetworkApplication, now = new Date()) {
  const notes = [
    "[CANDIDATURE NETWORK]",
    `Formule souhaitée : ${planLabel(data.plan_wanted)}`,
    `Profil : ${data.profile_type}`,
    `Zones : ${formatZones(data.zones)}`,
    `Volume biens : ${data.property_count}`,
    data.message?.trim() ? `\nMessage :\n${data.message.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return {
    name: `${data.first_name} ${data.last_name}`.trim(),
    phone: data.phone,
    email: data.email,
    notes,
    source: NETWORK_LEAD_SOURCE,
    status: "New",
    created_at: now.toISOString(),
  };
}
