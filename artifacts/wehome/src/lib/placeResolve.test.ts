import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));
import { pickBestPlace, type Place } from "./geo";

const q = (slug: string, name: string, listings: number, matched_on: string | null, aliases: string[] = []): Place => ({
  type: "quartier",
  slug,
  name,
  name_ar: null,
  city: { slug: "casablanca", name: "Casablanca" },
  province: null,
  region: null,
  label: `${name}, Casablanca`,
  validated: true,
  listings,
  matched_on,
  aliases,
});

// What the CRM returns for ?q=anfa&city=casablanca&kind=quartier (the real answer, 2026-12).
const anfa = [
  q("anfa-anfa-superieur", "Anfa / Anfa Supérieur", 2, "anfa"),
  q("ain-diab-corniche", "Ain Diab / Corniche", 3, "anfa heaven ain diab"),
  q("casa-anfa", "Casa Anfa", 0, null),
  q("le-domaine-d-anfa", "Le Domaine D'Anfa", 0, null),
];

describe("pickBestPlace", () => {
  it("finds Anfa / Anfa Supérieur for /acheter/casablanca/anfa, not the quartier that only contains the word in an alias", () => {
    expect(pickBestPlace(anfa, "anfa")?.slug).toBe("anfa-anfa-superieur");
  });
  it("ignores accents, case and dashes", () => {
    expect(pickBestPlace([q("maarif", "Maârif", 4, "maarif")], "MAARIF")?.slug).toBe("maarif");
    expect(pickBestPlace([q("ain-diab-corniche", "Ain Diab / Corniche", 3, "ain diab")], "ain-diab")?.slug).toBe("ain-diab-corniche");
  });
  it("takes the only candidate even when the spelling is not exact", () => {
    expect(pickBestPlace([q("bouskoura", "Bouskoura", 3, null)], "bouskou")?.slug).toBe("bouskoura");
  });
  it("says nothing when it is ambiguous or when nothing came back", () => {
    expect(pickBestPlace([q("a-nord", "Zone Nord A", 1, null), q("b-nord", "Zone Nord B", 1, null)], "nord")).toBeNull();
    expect(pickBestPlace([], "anfa")).toBeNull();
    expect(pickBestPlace(anfa, "")).toBeNull();
  });
});
