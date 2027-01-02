// ── Website Property shape (used by all components) ──────────────────────────

import type { LandFacts } from "./land";
import { isLandType, type LandSubmissionFields } from "./land";

export interface Property {
  id: string;
  title: string;
  type: string;
  transaction: "Vente" | "Location";
  location: string;
  /** The city and neighbourhood the location string is built from, kept apart for filtering and links. */
  city?: string;
  neighborhood?: string;
  price: number;
  priceLabel?: string;
  isRental: boolean;
  surface: number;
  surfaceLabel?: string;
  furnished: boolean;
  beds?: number;
  salons?: number;
  baths?: number;
  rooms?: number;
  floor?: string;
  description: string;
  gradientClass: string;
  photoUrl?: string;
  imageCount?: number;
  photos?: string[];
  reference?: string;
  agent?: string;
  agentId?: string; // FK to agents.id — used for agent widget on bien page
  isNew?: boolean;
  features?: string[];
  lat?: number;
  lng?: number;
  address?: string;
  /** Lifecycle status (synced from CRM). Defaults to "Disponible" when null/missing. */
  status?: PropertyStatus;
  /** Manual Pépite du Mois flag set from the CRM. */
  isPepite?: boolean;
  /** Land facts (use, legal status, height, COS, CES, frontage, road, networks): plots only. */
  land?: LandFacts;
}

/** Lifecycle status — mirrors the CRM PropertyStatus type. */
export type PropertyStatus =
  | "Disponible"
  | "Réservé"
  | "Sous compromis"
  | "Loué"
  | "Vendu"
  | "Retiré"
  | "Archivé";

/** Statuses that should appear in public listings (active inventory). */
export const ACTIVE_PROPERTY_STATUSES: PropertyStatus[] = [
  "Disponible",
  "Réservé",
  "Sous compromis",
];

// ── Filter params (URL ↔ query state) ────────────────────────────────────────

export interface FilterParams {
  transaction?: "Vente" | "Location";
  /** Multi-select: list of property types (e.g. ["Appartement", "Villa"]) */
  types?: string[];
  city?: string; // free text: searches city + neighborhood (legacy links, text the reference does not know)
  /** A place of the reference, as in its clean URL: "casablanca" or "casablanca/maarif". */
  place?: string;
  /** Several places (plain-words search): the listing must be in one of them. Never set together with `place`. */
  places?: string[];
  /** "un": the results open one home at a time (`n` is the 1-based rank of the one shown). Absent: the list. */
  vue?: "un";
  n?: number;
  search?: string; // free text
  prix_min?: number;
  prix_max?: number;
  surface_min?: number;
  surface_max?: number;
  /** Multi-select bedroom counts. 5 means "5 or more". e.g. [2, 3, 4] */
  chambres?: number[];
  /** Multi-select bathroom counts. 4 means "4 or more". */
  sdb?: number[];
  /** Multi-select living-room counts (salons). 4 means "4 or more". */
  salons?: number[];
  /** Multi-select condition. e.g. ["Neuf", "Bon état"] */
  etat?: string[];
  is_furnished?: boolean;
  features?: string[];
  agent_id?: string; // filter by agent UUID
  sort?: "recent" | "prix_asc" | "prix_desc" | "surface";
  page?: number;
}

/** Helper to parse a comma-separated number list from a URL param. */
function parseNumList(s: string | null | undefined): number[] | undefined {
  if (!s) return undefined;
  const arr = s
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isFinite(n));
  return arr.length ? arr : undefined;
}

/** Helper to parse a comma-separated string list from a URL param. */
function parseStrList(s: string | null | undefined): string[] | undefined {
  if (!s) return undefined;
  const arr = s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return arr.length ? arr : undefined;
}

const PLACE_KEY = /^[a-z0-9-]+(\/[a-z0-9-]+)?$/;

/** `lieu=casablanca/maarif` is one place; `lieu=casablanca/maarif,rabat` is several (each one a clean key, at most 5). */
function parsePlaces(raw: string | null): { place?: string; places?: string[] } {
  if (!raw) return {};
  const keys = raw
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter((k) => PLACE_KEY.test(k))
    .slice(0, 5);
  if (keys.length === 0) return { place: raw };
  return keys.length === 1 ? { place: keys[0] } : { places: keys };
}

/** Parse URLSearchParams string → FilterParams.
 *  Accepts both the new multi-select format (`types=Villa,Studio`) AND legacy
 *  single-value params (`type=Villa`, `chambres_min=2`) for backwards compat. */
export function parseFilterParams(search: string): FilterParams {
  const s = search.startsWith("?") ? search.slice(1) : search;
  const p = new URLSearchParams(s);
  const transaction = p.get("transaction");
  const sort = p.get("tri");

  // Type: prefer multi, fall back to legacy single
  const types = parseStrList(p.get("types")) ?? (p.get("type") ? [p.get("type")!] : undefined);

  // Chambres: prefer multi, fall back to legacy chambres_min → [n, n+1, …, 5]
  let chambres = parseNumList(p.get("chambres"));
  if (!chambres) {
    const legacy = p.get("chambres_min");
    if (legacy) {
      const n = Math.max(1, Math.min(5, Number(legacy)));
      chambres = Number.isFinite(n) ? Array.from({ length: 6 - n }, (_, i) => n + i) : undefined;
    }
  }

  return {
    transaction: transaction === "Vente" || transaction === "Location" ? transaction : undefined,
    types,
    city: p.get("ville") || undefined,
    ...parsePlaces(p.get("lieu")),
    vue: p.get("vue") === "un" ? "un" : undefined,
    n: p.get("n") ? Math.max(1, Math.floor(Number(p.get("n"))) || 1) : undefined,
    search: p.get("q") || undefined,
    prix_min: p.get("prix_min") ? Number(p.get("prix_min")) : undefined,
    prix_max: p.get("prix_max") ? Number(p.get("prix_max")) : undefined,
    surface_min: p.get("surface_min") ? Number(p.get("surface_min")) : undefined,
    surface_max: p.get("surface_max") ? Number(p.get("surface_max")) : undefined,
    chambres,
    sdb: parseNumList(p.get("sdb")),
    salons: parseNumList(p.get("salons")),
    etat: parseStrList(p.get("etat")),
    is_furnished: p.get("meuble") === "1" ? true : undefined,
    features: parseStrList(p.get("equip")),
    agent_id: p.get("agent") || undefined,
    sort:
      sort === "recent" || sort === "prix_asc" || sort === "prix_desc" || sort === "surface"
        ? sort
        : undefined,
    page: p.get("page") ? Math.max(1, Number(p.get("page"))) : undefined,
  };
}

/** Build /biens URL from FilterParams */
export function buildSearchUrl(params: FilterParams): string {
  const p = new URLSearchParams();
  if (params.transaction) p.set("transaction", params.transaction);
  if (params.types?.length) p.set("types", params.types.join(","));
  if (params.city) p.set("ville", params.city);
  const clean = params.place && PLACE_KEY.test(params.place) ? params.place : null;
  const several = (params.places ?? []).filter((k) => PLACE_KEY.test(k)).slice(0, 5);
  // A place plus a transaction is a clean, shareable URL: /acheter/casablanca/maarif
  const base = clean && params.transaction ? placeUrl(clean, params.transaction) : null;
  if (clean && !base) p.set("lieu", clean);
  if (!clean && several.length > 1) p.set("lieu", several.join(","));
  else if (!clean && several.length === 1) p.set("lieu", several[0]);
  if (base) p.delete("transaction");
  if (params.search) p.set("q", params.search);
  if (params.prix_min) p.set("prix_min", String(params.prix_min));
  if (params.prix_max) p.set("prix_max", String(params.prix_max));
  if (params.surface_min) p.set("surface_min", String(params.surface_min));
  if (params.surface_max) p.set("surface_max", String(params.surface_max));
  if (params.chambres?.length) p.set("chambres", params.chambres.join(","));
  if (params.sdb?.length) p.set("sdb", params.sdb.join(","));
  if (params.salons?.length) p.set("salons", params.salons.join(","));
  if (params.etat?.length) p.set("etat", params.etat.join(","));
  if (params.is_furnished) p.set("meuble", "1");
  if (params.features?.length) p.set("equip", params.features.join(","));
  if (params.agent_id) p.set("agent", params.agent_id);
  if (params.sort && params.sort !== "recent") p.set("tri", params.sort);
  if (params.page && params.page > 1) p.set("page", String(params.page));
  if (params.vue === "un") p.set("vue", "un");
  if (params.vue === "un" && params.n && params.n > 1) p.set("n", String(params.n));
  const qs = p.toString();
  if (base) return qs ? `${base}?${qs}` : base;
  return qs ? `/biens?${qs}` : "/biens";
}

// ── Image helpers ─────────────────────────────────────────────────────────────

export function getPropertyImageUrl(id: string, index: number = 1): string {
  return `${import.meta.env.BASE_URL}images/properties/${id}_${index}.jpg`;
}

export function getPropertyImageUrls(property: Property): string[] {
  if (property.photos && property.photos.length > 0) {
    return property.photos;
  }
  const count = property.imageCount || 0;
  if (count === 0 && property.photoUrl) {
    return [`${import.meta.env.BASE_URL}images/properties/${property.id}.jpg`];
  }
  return Array.from({ length: count }, (_, i) => getPropertyImageUrl(property.id, i + 1));
}

// ── Gradient cycle ────────────────────────────────────────────────────────────

export const GRADIENTS = [
  "mesh-gradient-1",
  "mesh-gradient-2",
  "mesh-gradient-3",
  "mesh-gradient-4",
  "mesh-gradient-5",
  "mesh-gradient-6",
];

function g(i: number) {
  return GRADIENTS[i % GRADIENTS.length];
}

// ── Supabase row shape ────────────────────────────────────────────────────────

export interface SupabaseProperty {
  id: string;
  reference: string;
  type: string;
  transaction: string;
  neighborhood: string;
  city: string;
  price: string | number | null;
  surface: string | number | null;
  surface_construite: string | number | null;
  furnished: string | null;
  rooms: string | number | null;
  chambres: string | number | null;
  salons: string | number | null;
  salles_de_bains: string | number | null;
  status: string;
  agent: string | null;
  photos: string[];
  description: string | null;
  notes: string | null;
  owner: { name?: string; phone?: string; email?: string } | null;
  photo_status: string | null;
  published: boolean;
  /** CRM-controlled flag: when true, this property surfaces as the Pépite du Mois. */
  is_pepite?: boolean | null;
  created_at: string;
  // Optional newer columns (may be null if not yet added to DB)
  is_new?: boolean | null;
  features?: string[] | null;
  /** DB columns are `latitude`/`longitude`; the app-level `Property` exposes them as
   *  `lat`/`lng`. The translation happens at this boundary only — see mapSupabaseProperty
   *  and toDbRow. Do not rename these to lat/lng: no such columns exist. */
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  // Agent system columns
  agent_id?: string | null;
  titre?: string | null;
  photo_principale?: string | null;
  ville?: string | null;
  meuble?: boolean | null;
}

// ── Mapper: Supabase row → website Property ───────────────────────────────────

export function mapSupabaseProperty(p: SupabaseProperty, index: number): Property {
  const price = parseFloat(String(p.price ?? "0").replace(/[\s\u00a0,]/g, "")) || 0;
  const surface = parseFloat(String(p.surface ?? "0").replace(/[\s\u00a0,]/g, "")) || 0;
  const surfaceConstruite =
    parseFloat(String(p.surface_construite ?? "0").replace(/[\s\u00a0,]/g, "")) || 0;
  const rooms = parseInt(String(p.rooms ?? "0"), 10) || 0;
  const chambres = parseInt(String(p.chambres ?? "0"), 10) || 0;
  const salons = parseInt(String(p.salons ?? "0"), 10) || 0;
  const sallesDeBains = parseInt(String(p.salles_de_bains ?? "0"), 10) || 0;
  const isFurnished =
    p.meuble === true ||
    String(p.furnished ?? "")
      .toLowerCase()
      .includes("meublé");

  // Location: prefer city/ville column when set by agent, fallback to neighborhood+city
  const cityStr = p.ville || p.city || "";
  const neighborhoodStr = p.neighborhood || (p.address ?? "");
  const location = [neighborhoodStr, cityStr].filter(Boolean).join(", ") || cityStr;

  // Title: prefer explicit `titre`, then description first line, then type+location
  // Title: the listing's own, else "type à quartier, ville" (display only, lib/displayTitle.ts)
  const title = displayTitle({ title: p.titre, type: p.type, neighborhood: p.neighborhood, city: cityStr });

  const displaySurface = surfaceConstruite > 0 ? surfaceConstruite : surface;

  // Photos: prefer photo_principale + photos array for agent-uploaded properties
  let photos: string[] = [];
  if (p.photo_principale) {
    photos = [p.photo_principale, ...(p.photos ?? []).filter((u) => u !== p.photo_principale)];
  } else {
    photos = p.photos ?? [];
  }

  return {
    id: p.id,
    reference: p.reference,
    title,
    type: p.type,
    transaction: p.transaction === "Location" ? "Location" : "Vente",
    location,
    city: cityStr || undefined,
    neighborhood: neighborhoodStr || undefined,
    price,
    isRental: p.transaction === "Location",
    surface: displaySurface,
    furnished: isFurnished,
    rooms: rooms > 0 ? rooms : undefined,
    beds: chambres > 0 ? chambres : undefined,
    salons: salons > 0 ? salons : undefined,
    baths: sallesDeBains > 0 ? sallesDeBains : undefined,
    description: p.description ?? "",
    gradientClass: g(index),
    photos,
    imageCount: photos.length,
    agent: p.agent ?? undefined,
    agentId: p.agent_id ?? undefined,
    isNew: p.is_new === true,
    features: Array.isArray(p.features) ? p.features : [],
    lat: p.latitude ?? undefined,
    lng: p.longitude ?? undefined,
    address: p.address ?? undefined,
    status: (p.status as PropertyStatus | undefined) ?? "Disponible",
    isPepite: p.is_pepite === true,
  };
}

// ── Mapper: WeHome API DTO → website Property ────────────────────────────────
//
// The API already did the parsing the old mapper had to do by hand: price and
// surface arrive as numbers, `ville` is folded into `city`, and the cover shot
// is already at the head of `photos`. What is left here is presentation —
// building the display title and the location string, and turning zeros into
// `undefined` so the UI can hide empty rows.
//
// mapSupabaseProperty stays for the agent portal, which still reads Supabase
// directly (a later phase). The two produce the same `Property`.
export function mapApiProperty(p: ApiProperty, index: number): Property {
  const plot = isLandType(p.type);
  // A plot's surface is its land surface; anything else reads the built surface first.
  const surface = plot
    ? p.surfaceTerrain && p.surfaceTerrain > 0
      ? p.surfaceTerrain
      : (p.surface ?? 0) > 0
        ? (p.surface ?? 0)
        : (p.surfaceConstruite ?? 0)
    : p.surfaceConstruite && p.surfaceConstruite > 0
      ? p.surfaceConstruite
      : (p.surface ?? 0);
  const cityStr = p.city ?? "";
  const neighborhoodStr = p.neighborhood ?? "";
  const location = [neighborhoodStr, cityStr].filter(Boolean).join(", ") || cityStr;

  const title = displayTitle({ title: p.title, type: p.type, neighborhood: neighborhoodStr, city: cityStr });

  const rooms = p.rooms ?? 0;
  const beds = p.chambres ?? 0;
  const salons = p.salons ?? 0;
  const baths = p.sallesDeBains ?? 0;

  return {
    id: p.id ?? p.reference,
    reference: p.reference,
    title,
    type: p.type ?? "",
    transaction: p.transaction === "Location" ? "Location" : "Vente",
    location,
    city: cityStr || undefined,
    neighborhood: neighborhoodStr || undefined,
    price: p.price ?? 0,
    isRental: p.priceKind === "rental",
    surface,
    furnished: p.furnished === "furnished",
    rooms: rooms > 0 ? rooms : undefined,
    beds: beds > 0 ? beds : undefined,
    salons: salons > 0 ? salons : undefined,
    baths: baths > 0 ? baths : undefined,
    description: p.description ?? "",
    gradientClass: g(index),
    photos: p.photos,
    imageCount: p.photos.length,
    agent: p.agent?.name ?? undefined,
    agentId: p.agent?.id ?? undefined,
    // `is_new` was never a column; the old mapper's `p.is_new === true` was
    // always false. Kept explicit rather than silently dropped.
    isNew: false,
    features: p.features,
    lat: p.latitude ?? undefined,
    lng: p.longitude ?? undefined,
    // `address` is not part of the public projection: it is empty on every
    // published row, and publishing an exact street address is a decision to
    // take deliberately, not to inherit from an empty column.
    address: undefined,
    status: (p.status as PropertyStatus | undefined) ?? "Disponible",
    isPepite: p.isPepite,
    ...(plot && p.land ? { land: p.land } : {}),
  };
}

// ── Supabase query helpers ────────────────────────────────────────────────────

import { supabase } from "./supabase";
import { BUYER_ALERT_WORDING_VERSION, type BuyerAlertSource } from "./buyerAlertConsent";
import { FINANCING_WORDING_VERSION, type FinancingSource } from "./leadTransparency";
import type { ConsentLang } from "./consentTexts";
import { displayTitle } from "./displayTitle";
import { buildNetworkLead, type NetworkApplication } from "./networkApplication";
import { API_BASE } from "./wehome-api";
import { fetchPlaceByKey, normalizePlace, placeMatchesText, placeUrl, type Place } from "./geo";
import { apiFetchProperties, apiFetchProperty, type ApiProperty } from "./wehome-api";

const PAGE_SIZE = 12;

/** Is this listing in the place? Compared on every spelling the reference knows. */
export function propertyInPlace(p: Pick<Property, "city" | "neighborhood">, place: Place): boolean {
  if (place.type === "city") return placeMatchesText(place, p.city);
  // A quartier belongs to its city: same neighbourhood name in another city does not match.
  const inCity = !place.city || normalizePlace(p.city) === normalizePlace(place.city.name);
  return inCity && placeMatchesText(place, p.neighborhood);
}

/**
 * Fetch published properties with full filtering, sorting and pagination.
 * Server-side: transaction, type, city/neighborhood.
 * Client-side: price, surface, bedrooms, furnished (price is TEXT in DB).
 */
export async function fetchProperties(
  params?: FilterParams,
  opts: { all?: boolean } = {}
): Promise<{ data: Property[]; total: number }> {
  // ── TRANCHE 1 (ADR-015 Phase 2) ────────────────────────────────────────
  // The server-side gates — published, validated photos, active lifecycle —
  // now live in the API and are applied there. Everything below this fetch is
  // unchanged: the same client-side filtering, sorting and pagination, on the
  // same `Property` shape. Only where the rows come from has moved.
  // A reference place is matched below, client-side, against all its spellings ("Maarif" = "Maârif");
  // the API's own city filter is an accent-sensitive substring and would drop those listings.
  const place = params?.place ? await fetchPlaceByKey(params.place, params.transaction) : null;
  const manyPlaces = params?.places?.length
    ? (await Promise.all(params.places.map((k) => fetchPlaceByKey(k, params.transaction)))).filter((x): x is Place => x !== null)
    : null;
  const dtos = await apiFetchProperties({
    transaction: params?.transaction,
    types: params?.types,
    city: place || params?.place || params?.places?.length ? undefined : params?.city?.trim() || undefined,
    agentId: params?.agent_id,
  });

  let results = dtos.map((p, i) => mapApiProperty(p, i));

  // A place of the reference (city, or quartier of a city). An unknown key matches nothing.
  if (params?.place) {
    results = place ? results.filter((p) => propertyInPlace(p, place)) : [];
  }

  // Several places (plain-words search): in any of them. A key the reference does not know matches nothing; if none is known, nothing matches.
  if (params?.places?.length) {
    results = results.filter((p) => (manyPlaces ?? []).some((pl) => propertyInPlace(p, pl)));
  }

  // Client-side: free text search
  if (params?.search) {
    const q = params.search.toLowerCase();
    results = results.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        (p.reference ?? "").toLowerCase().includes(q)
    );
  }

  // Client-side: price (DB stores as TEXT)
  if (params?.prix_min) results = results.filter((p) => p.price >= params.prix_min!);
  if (params?.prix_max) results = results.filter((p) => p.price > 0 && p.price <= params.prix_max!);

  // Client-side: surface
  if (params?.surface_min) results = results.filter((p) => p.surface >= params.surface_min!);
  if (params?.surface_max)
    results = results.filter((p) => p.surface > 0 && p.surface <= params.surface_max!);

  // Client-side: chambres (multi-select, 5 means "5 or more")
  if (params?.chambres?.length) {
    const wanted = new Set(params.chambres);
    const hasFive = wanted.has(5);
    results = results.filter((p) => {
      const n = p.beds ?? p.rooms ?? 0;
      if (n <= 0) return false;
      return wanted.has(n) || (hasFive && n >= 5);
    });
  }

  // Client-side: salles de bains (multi-select, 4 means "4 or more")
  if (params?.sdb?.length) {
    const wanted = new Set(params.sdb);
    const hasMax = wanted.has(4);
    results = results.filter((p) => {
      const n = p.baths ?? 0;
      if (n <= 0) return false;
      return wanted.has(n) || (hasMax && n >= 4);
    });
  }

  // Client-side: salons (multi-select, 4 means "4 or more")
  if (params?.salons?.length) {
    const wanted = new Set(params.salons);
    const hasMax = wanted.has(4);
    results = results.filter((p) => {
      const n = p.salons ?? 0;
      if (n <= 0) return false;
      return wanted.has(n) || (hasMax && n >= 4);
    });
  }

  // Client-side: état (state of the property) — looked up in features list since
  // the DB doesn't yet have a dedicated column. Matches "Neuf", "Bon état", "À rénover".
  if (params?.etat?.length) {
    const wanted = new Set(params.etat.map((x) => x.toLowerCase()));
    results = results.filter((p) => (p.features ?? []).some((f) => wanted.has(f.toLowerCase())));
  }

  // Client-side: furnished
  if (params?.is_furnished) results = results.filter((p) => p.furnished);

  // Client-side: features (must include ALL selected features)
  if (params?.features?.length) {
    results = results.filter((p) => params.features!.every((f) => (p.features ?? []).includes(f)));
  }

  // Client-side sort (overrides default "recent" from server order)
  const sort = params?.sort ?? "recent";
  if (sort === "prix_asc") results.sort((a, b) => a.price - b.price);
  else if (sort === "prix_desc") results.sort((a, b) => b.price - a.price);
  else if (sort === "surface") results.sort((a, b) => b.surface - a.surface);
  // "recent" already sorted by DB

  const total = results.length;

  // One home at a time shows them all, in the order of the list: no page.
  if (opts.all) return { data: results, total };

  // Pagination
  const page = Math.max(1, params?.page ?? 1);
  const paged = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return { data: paged, total };
}

/** Fetch a single property by id (published or agent-owned preview) */
export async function fetchProperty(id: string): Promise<Property | null> {
  // ── TRANCHE 2 (ADR-015 Phase 2) ────────────────────────────────────────
  // The API accepts the UUID this page has always been routed on, as well as
  // the public reference. Returns null on 404, which is what the favourites
  // page relies on to prune listings that are gone.
  const dto = await apiFetchProperty(id);
  return dto ? mapApiProperty(dto, 0) : null;
}

/** The homes the home page picks its three from: online, with a photo and a price, pépite first, then newest (the order is decided by the API).
 *  Only active inventory (Disponible / Réservé / Sous compromis): sold, rented and archived homes never surface. The page takes the first three
 *  that are not the home of its opening photo. */
export async function fetchFeaturedProperties(): Promise<Property[]> {
  const dtos = await apiFetchProperties({ pepiteFirst: true, limit: 12 });
  return dtos
    .map((p, i) => mapApiProperty(p, i))
    .filter((p) => (p.photos?.length ?? 0) > 0 && p.price > 0 && !isLandType(p.type));
}

/** Save a lead from the contact form */
export async function submitLead(lead: {
  name: string;
  phone: string;
  email: string;
  message: string;
  property_reference?: string;
}): Promise<void> {
  const { error } = await supabase.from("leads").insert({
    name: lead.name,
    phone: lead.phone,
    email: lead.email,
    notes: lead.message,
    source: "Website WeHome",
    status: "New",
    property_reference: lead.property_reference ?? null,
    created_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/** Save a visit appointment.
 *  NB: there is no dedicated `appointments` table yet — we mirror the RDV
 *  into the existing `leads` table so the sales team sees them immediately
 *  in /espace-agent/dashboard/leads. When a real appointments module is built,
 *  this function can be redirected to that table without changing callers. */
export async function submitAppointment(appt: {
  property_id: string;
  property_title: string;
  agent_name?: string;
  visitor_name: string;
  visitor_phone: string;
  visitor_email?: string;
  appointment_date: string; // YYYY-MM-DD
  appointment_time: string; // HH:MM
  notes?: string;
}): Promise<void> {
  const dateFr = (() => {
    try {
      return new Date(`${appt.appointment_date}T${appt.appointment_time}:00`).toLocaleString(
        "fr-FR",
        {
          dateStyle: "full",
          timeStyle: "short",
        }
      );
    } catch {
      return `${appt.appointment_date} à ${appt.appointment_time}`;
    }
  })();

  const noteBody = [
    `[RDV demandé] ${dateFr}`,
    `Bien : ${appt.property_title}${appt.agent_name ? ` · Agent : ${appt.agent_name}` : ""}`,
    appt.notes?.trim() ? `\n${appt.notes.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { error } = await supabase.from("leads").insert({
    name: appt.visitor_name,
    phone: appt.visitor_phone,
    email: appt.visitor_email ?? null,
    notes: noteBody,
    source: "RDV — Visite",
    status: "New",
    property_reference: appt.property_id,
    created_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/** A search need from the contact page ("Acheter un bien" / "Louer un bien"): quartier, bedrooms, budget range and surface
 *  go to the CRM as structured fields through the one database function `submit_search_need`. It stores a quartier only when
 *  exactly one quartier of that city carries that name. If the function is not deployed yet (PGRST202) the old free-text lead is
 *  sent instead, so a visitor is never lost. */
export interface SearchNeed {
  name: string;
  phone: string;
  email?: string;
  kind: "achat" | "location";
  city_slug?: string | null;
  quartier_name?: string | null;
  bedrooms_min?: number | null;
  bedrooms_max?: number | null;
  budget_min?: number | null;
  budget_max?: number | null;
  surface_min?: number | null;
  message: string;
}

export async function submitSearchNeed(need: SearchNeed): Promise<void> {
  const { error } = await supabase.rpc("submit_search_need", {
    p_name: need.name,
    p_phone: need.phone,
    p_email: need.email || null,
    p_kind: need.kind,
    p_city_slug: need.city_slug ?? null,
    p_quartier_name: need.quartier_name ?? null,
    p_bedrooms_min: need.bedrooms_min ?? null,
    p_bedrooms_max: need.bedrooms_max ?? null,
    p_budget_min: need.budget_min ?? null,
    p_budget_max: need.budget_max ?? null,
    p_surface_min: need.surface_min ?? null,
    p_note: need.message || null,
  });
  if (!error) return;
  if (error.code === "PGRST202") {
    return submitLead({
      name: need.name,
      phone: need.phone,
      email: need.email ?? "",
      message: need.message,
    });
  }
  throw error;
}

/** Opt-in to buyer alerts, recorded AFTER the form went through and only when the box was ticked. The database stores the date, the source and the
 *  wording version. Never throws: a failure here must not lose the visitor's request (the visitor just gets no alerts). */
export async function recordBuyerAlertConsent(
  email: string,
  source: BuyerAlertSource,
  lang: ConsentLang = "fr"
): Promise<void> {
  try {
    await supabase.rpc("record_buyer_alert_consent", {
      p_email: email.trim(),
      p_source: source,
      p_version: BUYER_ALERT_WORDING_VERSION,
      p_lang: lang,
    });
  } catch {
    /* no consent recorded = no e-mail, which is the safe side */
  }
}

/** The separate financing box (CRM ADR-043). Called only after the form succeeded and only when the box was ticked. The database matches it to the
 *  visitor's own request (phone number + source, last 15 minutes) and answers the same either way. Failing records nothing: the safe side. */
export async function recordFinancingConsent(
  phone: string,
  source: FinancingSource,
  lang: ConsentLang = "fr"
): Promise<void> {
  try {
    await supabase.rpc("record_financing_consent", {
      p_phone: phone.trim(),
      p_source: source,
      p_version: FINANCING_WORDING_VERSION,
      p_lang: lang,
    });
  } catch {
    /* nothing recorded = no financing contact, which is the safe side */
  }
}

/** Ask for a visit with up to three proposed slots (listing page "Demander une visite").
 *  One call to the database function `request_visit`: it creates the need (with the usual lead alert) and a
 *  requested visit for the listing's agency, and refuses a bad or repeated request. If the function is not
 *  deployed yet (PGRST202) we fall back to the older single-slot lead so a visitor is never lost. */
export async function requestVisit(req: {
  property_id: string;
  property_title: string;
  agent_name?: string;
  visitor_name: string;
  visitor_phone: string;
  visitor_email?: string;
  slots: string[]; // ISO instants, 1 to 3
  notes?: string;
}): Promise<void> {
  const { error } = await supabase.rpc("request_visit", {
    p_property: req.property_id,
    p_name: req.visitor_name,
    p_phone: req.visitor_phone,
    p_email: req.visitor_email ?? null,
    p_slots: req.slots,
    p_note: req.notes ?? null,
  });
  if (!error) return;
  if (error.code === "PGRST202") {
    const first = new Date(req.slots[0]);
    const pad = (n: number) => String(n).padStart(2, "0");
    return submitAppointment({
      property_id: req.property_id,
      property_title: req.property_title,
      agent_name: req.agent_name,
      visitor_name: req.visitor_name,
      visitor_phone: req.visitor_phone,
      visitor_email: req.visitor_email,
      appointment_date: `${first.getFullYear()}-${pad(first.getMonth() + 1)}-${pad(first.getDate())}`,
      appointment_time: `${pad(first.getHours())}:${pad(first.getMinutes())}`,
      notes: req.notes,
    });
  }
  throw error;
}

/** Save a network partner application.
 *  NB: there is no dedicated `network_partners` table yet — we mirror the
 *  application into the existing `leads` table so the sales team sees them
 *  immediately. When a real partners module is built, this function can be
 *  redirected to that table without changing callers. */
export async function submitNetworkApplication(data: NetworkApplication): Promise<void> {
  // An application is a lead (no account is created); the database's new-lead alert fires on insert.
  const { error } = await supabase.from("leads").insert(buildNetworkLead(data));
  if (error) throw error;
}

/* ────────────────────────────────────────────────────────────────────────────
 * Particulier (FSBO) submission — public self-publishing
 *
 * Inserts a row into `properties` with `agent_id = null` (no agent),
 * status pending validation, owner contact stored in the `owner` JSON column.
 * Uses the existing `agent-photos` bucket under a `particuliers/` prefix.
 * ────────────────────────────────────────────────────────────────────────── */

export interface ParticulierSubmission extends Partial<Omit<LandSubmissionFields, "prix" | "surface">> {
  // Bien
  type: string;
  transaction: "Vente" | "Location";
  ville: string;
  quartier?: string;
  adresse?: string;
  prix: number;
  surface: number;
  chambres?: number;
  salles_de_bains?: number;
  salons?: number;
  meuble?: boolean;
  description: string;
  photo_session: string; // see lib/seller-photos.ts
  photo_slots: number[]; // in display order, the first is the cover
  features?: string[];
  // Vendeur
  vendeur_nom: string;
  vendeur_prenom: string;
  vendeur_email: string;
  vendeur_telephone: string;
  vendeur_message?: string;
}

/** Submit a particulier listing: seller lead + unpublished listing to review.
 *  The CRM does the writing; visitors have no write access. */
export async function submitParticulierProperty(
  s: ParticulierSubmission
): Promise<{ reference: string | null }> {
  const res = await fetch(`${API_BASE}/api/v1/submissions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(s),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `Erreur ${res.status}`);
  return data;
}

// ── Legacy constants ──────────────────────────────────────────────────────────

export const PROPERTY_TYPES = [
  "Villa",
  "Appartement",
  "Penthouse",
  "Duplex",
  "Triplex",
  "Studio",
  "Bureau",
  "Terrain",
  "Terrain industriel",
  "Commerce",
  "Ferme",
  "Rez de jardin",
  "Bâtiment industriel",
];

export const PAGE_SIZE_EXPORT = PAGE_SIZE;

// ── Agent interfaces ──────────────────────────────────────────────────────────

export interface Agent {
  id: string;
  user_id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  photo_url?: string;
  bio?: string;
  specialites?: string[];
  actif: boolean;
  slug?: string;
  created_at: string;
  updated_at?: string;
  // Agent portal fields (added via migration)
  role?: "admin" | "agent_interne" | "agent_partenaire";
  nom_agence?: string;
  logo_agence_url?: string;
  ville?: string;
  statut?: "pending" | "actif" | "suspendu";
  date_activation?: string;
  abonnement?: "essai" | "basic" | "premium";
  listings_limit?: number;
}

/** What a visitor may know about an agent: no contact details, role or plan. */
export type PublicAgent = Pick<
  Agent,
  | "id"
  | "slug"
  | "prenom"
  | "nom"
  | "photo_url"
  | "bio"
  | "specialites"
  | "ville"
  | "nom_agence"
  | "logo_agence_url"
  | "created_at"
> & {
  /** Closings WeHome checked against the signed document (CRM ADR-044). A count only: never a price, a name or a place. Absent before the CRM migration. */
  ventes_verifiees?: number | null;
};

export interface AgentProperty {
  id: string;
  titre?: string; // → titre column (custom listing title)
  adresse?: string; // → neighborhood + address columns
  ville?: string; // → city column
  prix?: string; // → price column
  type?: string;
  transaction?: string;
  statut?: string; // → status column  ("Actif" | "Inactif" | "Vendu" | "Loué")
  photo_principale?: string;
  photos?: string[];
  surface_construite?: string;
  chambres?: number;
  salles_de_bains?: number;
  salons?: number;
  description?: string;
  agent_id?: string;
  actif?: boolean; // → published column
  meuble?: boolean; // → meuble column
  features?: string[];
  lat?: number;
  lng?: number;
  created_at?: string;
}

// ── Agent CRUD ────────────────────────────────────────────────────────────────

export async function fetchAgents(): Promise<PublicAgent[]> {
  // The view already keeps active agents only.
  const { data, error } = await supabase
    .from("agents_public")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as PublicAgent[];
}

export async function fetchAgentBySlug(slug: string): Promise<PublicAgent | null> {
  const { data, error } = await supabase
    .from("agents_public")
    .select("*")
    .eq("slug", slug)
    .single();
  if (error) return null;
  return data as PublicAgent;
}

export async function fetchAgentById(agentId: string): Promise<PublicAgent | null> {
  const { data, error } = await supabase
    .from("agents_public")
    .select("*")
    .eq("id", agentId)
    .single();
  if (error) return null;
  return data as PublicAgent;
}

/** An agent's published listings, for their public profile page. */
export async function fetchAgentListings(agentId: string): Promise<Property[]> {
  const dtos = await apiFetchProperties({ agentId });
  return dtos.map((p, i) => mapApiProperty(p, i));
}

export async function fetchMyAgent(userId: string): Promise<Agent | null> {
  const { data, error } = await supabase.from("agents").select("*").eq("user_id", userId).single();
  if (error) return null;
  return data as Agent;
}

export async function fetchAgentProperties(agentId: string): Promise<AgentProperty[]> {
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as AgentProperty[];
}

export async function updateAgentProfile(
  userId: string,
  updates: Partial<Omit<Agent, "id" | "user_id" | "created_at">>
): Promise<Agent> {
  const { data, error } = await supabase
    .from("agents")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .select()
    .single();
  if (error) throw error;
  return data as Agent;
}

export async function uploadAgentPhoto(file: File, agentId: string): Promise<string> {
  const ext = file.name.split(".").pop();
  const path = `agents/${agentId}/avatar.${ext}`;
  const { error } = await supabase.storage
    .from("agent-photos")
    .upload(path, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from("agent-photos").getPublicUrl(path);
  return data.publicUrl;
}

// ── Property CRUD (for agent dashboard) ──────────────────────────────────────

/** Map AgentProperty fields → DB column names (explicit — never spreads unknown keys) */
/** Exported for unit testing of the DB naming boundary. */
export function toDbRow(props: Partial<AgentProperty>) {
  const row: Record<string, unknown> = {};

  // Direct mappings (same name in AgentProperty and DB)
  if (props.titre !== undefined) row.titre = props.titre;
  if (props.ville !== undefined) row.ville = props.ville;
  if (props.type !== undefined) row.type = props.type;
  if (props.transaction !== undefined) row.transaction = props.transaction;
  if (props.description !== undefined) row.description = props.description;
  if (props.chambres !== undefined) row.chambres = props.chambres;
  if (props.salons !== undefined) row.salons = props.salons;
  if (props.salles_de_bains !== undefined) row.salles_de_bains = props.salles_de_bains;
  if (props.surface_construite !== undefined) row.surface_construite = props.surface_construite;
  if (props.photo_principale !== undefined) row.photo_principale = props.photo_principale;
  if (props.photos !== undefined) row.photos = props.photos;
  if (props.agent_id !== undefined) row.agent_id = props.agent_id;
  if (props.meuble !== undefined) row.meuble = props.meuble;
  if (props.features !== undefined) row.features = props.features;
  // App-level lat/lng -> DB columns latitude/longitude (the only names that exist).
  if (props.lat !== undefined) row.latitude = props.lat;
  if (props.lng !== undefined) row.longitude = props.lng;

  // Field renames
  if (props.prix !== undefined) row.price = props.prix; // prix → price
  if (props.actif !== undefined) row.published = props.actif; // actif → published
  if (props.adresse !== undefined) row.neighborhood = props.adresse; // adresse → neighborhood
  if (props.statut !== undefined) row.status = props.statut; // statut → status

  return row;
}

export async function createAgentProperty(
  agentId: string,
  props: Partial<AgentProperty>
): Promise<AgentProperty> {
  const row = {
    ...toDbRow(props),
    agent_id: agentId,
    published: props.actif !== false,
    photo_status: "✅ Photos OK", // so it appears on public listings immediately
    reference: `WH-${Date.now()}`, // auto-generate reference
  };
  const { data, error } = await supabase.from("properties").insert(row).select().single();
  if (error) throw error;
  return data as AgentProperty;
}

export async function updateAgentProperty(
  propertyId: string,
  agentId: string,
  updates: Partial<AgentProperty>
): Promise<AgentProperty> {
  const { data, error } = await supabase
    .from("properties")
    .update(toDbRow(updates))
    .eq("id", propertyId)
    .eq("agent_id", agentId)
    .select()
    .single();
  if (error) throw error;
  return data as AgentProperty;
}

export async function deleteAgentProperty(propertyId: string, agentId: string): Promise<void> {
  const { error } = await supabase
    .from("properties")
    .delete()
    .eq("id", propertyId)
    .eq("agent_id", agentId);
  if (error) throw error;
}

/** Fetch a single agent property by ID for the dashboard edit page */
export async function fetchAgentPropertyById(
  propertyId: string,
  agentId: string
): Promise<AgentProperty | null> {
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .eq("id", propertyId)
    .eq("agent_id", agentId)
    .single();
  if (error) return null;
  const p = data as SupabaseProperty & AgentProperty;
  // Normalize back to AgentProperty shape
  return {
    id: p.id,
    titre: p.titre ?? undefined,
    adresse: p.neighborhood ?? p.address ?? undefined,
    ville: p.ville ?? p.city ?? undefined,
    prix: String(p.price ?? ""),
    type: p.type,
    transaction: p.transaction,
    surface_construite: String(p.surface_construite ?? ""),
    chambres: p.chambres ? Number(p.chambres) : undefined,
    salles_de_bains: p.salles_de_bains ? Number(p.salles_de_bains) : undefined,
    salons: p.salons ? Number(p.salons) : undefined,
    description: p.description ?? undefined,
    agent_id: p.agent_id ?? undefined,
    actif: (p as any).published !== false,
    statut: (p as any).status ?? undefined,
    photo_principale: p.photo_principale ?? (Array.isArray(p.photos) ? p.photos[0] : undefined),
    photos: Array.isArray(p.photos)
      ? p.photo_principale
        ? p.photos.filter((u) => u !== p.photo_principale)
        : p.photos.slice(1)
      : [],
    meuble: p.meuble ?? false,
    features: Array.isArray(p.features) ? p.features : [],
    lat: (p as any).latitude ?? undefined,
    lng: (p as any).longitude ?? undefined,
    created_at: p.created_at,
  };
}

export async function uploadPropertyPhoto(
  file: File,
  propertyId: string,
  index: number
): Promise<string> {
  const ext = file.name.split(".").pop();
  const path = `properties/${propertyId}/${index}.${ext}`;
  const { error } = await supabase.storage
    .from("property-photos")
    .upload(path, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from("property-photos").getPublicUrl(path);
  return data.publicUrl;
}

// ── Estimation lead ──────────────────────────────────────────────────────────

export interface EstimationLead {
  type_bien: string;
  quartier: string;
  superficie: number | null;
  chambres: string;
  etat: string;
  etage: string;
  caracteristiques: string[];
  motivation: string;
  nom: string;
  telephone: string;
  email: string;
  message?: string;
}

export async function submitEstimationLead(lead: EstimationLead): Promise<void> {
  const { error } = await supabase.from("estimation_leads").insert({ ...lead, status: "new" });
  if (error) throw error;
}

