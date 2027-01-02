/**
 * Land plots on the website (ADR-049 of the CRM). "Terrain" and "Terrain industriel" are their own family: no rooms, bathrooms,
 * floor or furnishing; a use, a legal status and the facts a buyer asks for first. Pure.
 *
 * The API serves a surface in m² and a TOTAL price. Hectares and a price per m² are a convenience of the forms:
 * they are converted here before anything is sent, the same way the CRM converts them.
 */

export const LAND_TYPES = ["Terrain", "Terrain industriel"] as const;

const fold = (s: unknown): string =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Terrain, Terrain industriel, Terrain agricole…: a type that starts with the word. "Interterrain" is not land. */
export function isLandType(type: unknown): boolean {
  return /^terrain\b/.test(fold(type));
}

/** The keys the database stores, in the order the forms offer them. */
export const LAND_USE_KEYS = ["villa", "immeuble", "commerce", "industriel", "touristique", "agricole"] as const;
export type LandUseKey = (typeof LAND_USE_KEYS)[number];
export const LAND_LEGAL_KEYS = ["titre", "requisition", "melkia"] as const;
export type LandLegalKey = (typeof LAND_LEGAL_KEYS)[number];

export const isLandUse = (v: unknown): v is LandUseKey => (LAND_USE_KEYS as readonly string[]).includes(String(v));
export const isLandLegal = (v: unknown): v is LandLegalKey => (LAND_LEGAL_KEYS as readonly string[]).includes(String(v));

/** What the API serves for a plot (PublicLandDTO of the CRM). */
export interface LandFacts {
  use: string | null;
  legalStatus: string | null;
  /** Allowed height: R+n. */
  maxFloors: number | null;
  cos: number | null;
  ces: number | null;
  frontageM: number | null;
  facades: number | null;
  roadWidthM: number | null;
  water: boolean | null;
  electricity: boolean | null;
  sewer: boolean | null;
  avna: boolean | null;
}

// ─── Typed values → what is sent ────────────────────────────────────────────────

export const HECTARE_M2 = 10_000;
export type SurfaceUnit = "m2" | "ha";
export type PriceMode = "total" | "per_m2";

/** "2,5" or "1 250" → 2.5 / 1250. Null for anything else (no sign, no letters). */
export function parseDecimal(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : null;
  const t = String(v ?? "")
    .replace(/[\s  ]/g, "")
    .replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** The surface in whole m², from what was typed in m² or hectares. */
export function surfaceToM2(v: unknown, unit: SurfaceUnit): number | null {
  const n = parseDecimal(v);
  if (n === null || n <= 0) return null;
  const m2 = Math.round(unit === "ha" ? n * HECTARE_M2 : n);
  return m2 > 0 ? m2 : null;
}

/** The TOTAL price, from a total or a price per m². A price per m² needs the surface. */
export function priceToTotal(v: unknown, mode: PriceMode, surfaceM2: number | null): number | null {
  const n = parseDecimal(v);
  if (n === null || n <= 0) return null;
  if (mode === "total") return Math.round(n);
  if (!surfaceM2 || surfaceM2 <= 0) return null;
  return Math.round(n * surfaceM2);
}

/** Price per m², rounded; null when either figure is missing. */
export function pricePerM2(totalMad: number | null | undefined, surfaceM2: number | null | undefined): number | null {
  if (!totalMad || !surfaceM2 || totalMad <= 0 || surfaceM2 <= 0) return null;
  return Math.round(totalMad / surfaceM2);
}

export const MIN_SURFACE_M2 = 50;
/** Under this total (MAD), or under MIN_PRICE_PER_M2_GATE MAD/m², land for sale that is not agricultural counts as missing its price (the CRM's gate). */
export const MIN_TOTAL_PRICE_GATE = 50_000;
export const MIN_PRICE_PER_M2_GATE = 50;
export const MIN_PRICE_PER_M2_CITY = 100;

export type LandWarningCode = "surface_small" | "price_missing" | "price_per_m2_low";

/** The codes that the CRM's publication gate refuses on: the team cannot publish the plot until the seller's figure is corrected. */
export const LAND_MISSING_CODES: LandWarningCode[] = ["surface_small", "price_missing"];

/**
 * What looks wrong in what was typed. The same two rules as the CRM's publication gate (ADR-049): a surface under 50 m² (check the unit: m² or hectares)
 * and, for land for sale that is not agricultural (no use yet = not agricultural), a total under 50 000 MAD or under 50 MAD/m² ("looks like a price per m²")
 * count as MISSING. Farmland keeps the warning only (under 100 MAD/m² in a city). Nothing here blocks the form: the plot is sent, the team corrects it.
 */
export function landWarnings(input: {
  surfaceM2: number | null;
  totalMad: number | null;
  city?: string | null;
  use?: string | null;
}): LandWarningCode[] {
  const out: LandWarningCode[] = [];
  if (input.surfaceM2 !== null && input.surfaceM2 > 0 && input.surfaceM2 < MIN_SURFACE_M2) out.push("surface_small");
  const per = pricePerM2(input.totalMad, input.surfaceM2);
  const missingPrice =
    input.use !== "agricole" &&
    input.totalMad !== null &&
    input.totalMad > 0 &&
    (input.totalMad < MIN_TOTAL_PRICE_GATE || (per !== null && per < MIN_PRICE_PER_M2_GATE));
  if (missingPrice) out.push("price_missing");
  else if (per !== null && per < MIN_PRICE_PER_M2_CITY && String(input.city ?? "").trim() !== "") out.push("price_per_m2_low");
  return out;
}

export const formatMaxFloors = (n: number | null | undefined): string => (n === null || n === undefined ? "" : `R+${n}`);

// ─── The public publish form (/publier) ─────────────────────────────────────────

export type TriState = "" | "yes" | "no";

/** What the visitor typed for a plot: everything is text, as in the form. */
export interface LandFormInput {
  surface: string;
  unit: SurfaceUnit;
  price: string;
  mode: PriceMode;
  use: string;
  legal: string;
  maxFloors: string;
  cos: string;
  ces: string;
  frontage: string;
  facades: string;
  road: string;
  water: TriState;
  electricity: TriState;
  sewer: TriState;
  avna: TriState;
}

export const EMPTY_LAND_INPUT: LandFormInput = {
  surface: "",
  unit: "m2",
  price: "",
  mode: "total",
  use: "",
  legal: "",
  maxFloors: "",
  cos: "",
  ces: "",
  frontage: "",
  facades: "",
  road: "",
  water: "",
  electricity: "",
  sewer: "",
  avna: "",
};

export type LandInputProblem = "surface" | "price" | "use" | "legal";

export interface LandSubmissionFields {
  prix: number;
  surface: number;
  land_use: string;
  land_legal_status: string;
  land_max_floors?: number;
  land_cos?: number;
  land_ces?: number;
  land_frontage_m?: number;
  land_facades?: number;
  land_road_width_m?: number;
  land_water?: boolean;
  land_electricity?: boolean;
  land_sewer?: boolean;
  land_avna?: boolean;
}

const tri = (v: TriState): boolean | undefined => (v === "yes" ? true : v === "no" ? false : undefined);

/** A typed number kept only when it is inside the limits the database enforces; anything else is simply not sent. */
function within(v: string, min: number, max: number, integer = false): number | undefined {
  const n = parseDecimal(v);
  if (n === null || n < min || n > max) return undefined;
  return integer ? (Number.isInteger(n) ? n : undefined) : n;
}

/**
 * What the public form sends for a plot: surface in m², TOTAL price, and the land facts. The private title number is
 * not asked on the public form. Returns the first problem when a required figure is missing.
 */
export function buildLandSubmission(i: LandFormInput): { ok: true; fields: LandSubmissionFields } | { ok: false; problem: LandInputProblem } {
  const surfaceM2 = surfaceToM2(i.surface, i.unit);
  if (surfaceM2 === null) return { ok: false, problem: "surface" };
  const total = priceToTotal(i.price, i.mode, surfaceM2);
  if (total === null) return { ok: false, problem: "price" };
  if (!isLandUse(i.use)) return { ok: false, problem: "use" };
  if (!isLandLegal(i.legal)) return { ok: false, problem: "legal" };
  const f: LandSubmissionFields = { prix: total, surface: surfaceM2, land_use: i.use, land_legal_status: i.legal };
  const set = <K extends keyof LandSubmissionFields>(k: K, v: LandSubmissionFields[K] | undefined) => {
    if (v !== undefined) f[k] = v;
  };
  set("land_max_floors", within(i.maxFloors, 0, 60, true));
  set("land_cos", within(i.cos, 0, 20));
  set("land_ces", within(i.ces, 0, 1));
  set("land_frontage_m", within(i.frontage, 0.01, 5000));
  set("land_facades", within(i.facades, 1, 4, true));
  set("land_road_width_m", within(i.road, 0, 200));
  set("land_water", tri(i.water));
  set("land_electricity", tri(i.electricity));
  set("land_sewer", tri(i.sewer));
  // AVNA only exists for farmland; anything else would be refused by the database.
  if (i.use === "agricole") set("land_avna", tri(i.avna));
  return { ok: true, fields: f };
}

/** The land facts of a submission, without the surface and the price (those are sent as their own fields). */
export function landFactsOf(f: LandSubmissionFields): Omit<LandSubmissionFields, "prix" | "surface"> {
  return Object.fromEntries(Object.entries(f).filter(([k]) => k !== "prix" && k !== "surface")) as Omit<LandSubmissionFields, "prix" | "surface">;
}
