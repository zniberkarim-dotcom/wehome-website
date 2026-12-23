import { describe, expect, it } from "vitest";
import {
  addCity,
  buildNetworkLead,
  formatZones,
  planLabel,
  removeCity,
  toggleQuartier,
  type Zone,
} from "./networkApplication";
import {
  FOUNDERS_OFFER,
  foundersPrice,
  MAX_CITIES,
  MAX_QUARTIERS_PER_CITY,
  NETWORK_LEAD_SOURCE,
  NETWORK_TIERS,
} from "./networkConfig";

const casa = { slug: "casablanca", name: "Casablanca" };
const rabat = { slug: "rabat", name: "Rabat" };
const q = (i: number) => ({ slug: `q${i}`, name: `Quartier ${i}` });

describe("zones", () => {
  it("adds several cities, once each", () => {
    let z: Zone[] = [];
    z = addCity(z, casa);
    z = addCity(z, rabat);
    z = addCity(z, casa);
    expect(z.map((x) => x.city.slug)).toEqual(["casablanca", "rabat"]);
    expect(removeCity(z, "rabat").map((x) => x.city.slug)).toEqual(["casablanca"]);
  });
  it("caps the cities", () => {
    let z: Zone[] = [];
    for (let i = 0; i < MAX_CITIES + 3; i++) z = addCity(z, { slug: `c${i}`, name: `C${i}` });
    expect(z).toHaveLength(MAX_CITIES);
  });
  it("toggles quartiers inside their own city, up to 10", () => {
    let z = addCity(addCity([], casa), rabat);
    z = toggleQuartier(z, "casablanca", q(1));
    z = toggleQuartier(z, "rabat", q(1));
    expect(z[0].quartiers).toHaveLength(1);
    expect(z[1].quartiers).toHaveLength(1);
    z = toggleQuartier(z, "casablanca", q(1));
    expect(z[0].quartiers).toHaveLength(0);
    for (let i = 0; i < MAX_QUARTIERS_PER_CITY + 4; i++) z = toggleQuartier(z, "casablanca", q(i));
    expect(z[0].quartiers).toHaveLength(MAX_QUARTIERS_PER_CITY);
    expect(z[1].quartiers).toHaveLength(1);
  });
  it("is written readably", () => {
    expect(formatZones([])).toBe("—");
    expect(
      formatZones([
        { city: casa, quartiers: [{ slug: "maarif", name: "Maârif" }, q(2)] },
        { city: rabat, quartiers: [] },
      ])
    ).toBe("Casablanca (Maârif, Quartier 2) ; Rabat");
  });
});

describe("the application lead", () => {
  const app = {
    first_name: "Youssef",
    last_name: "Benali",
    phone: "+212600000000",
    email: "a@b.c",
    profile_type: "Samsar",
    zones: [{ city: casa, quartiers: [q(1)] }],
    plan_wanted: "network_pro",
    property_count: "4-10",
    message: " Bonjour ",
  };
  it("is a lead with the clear source and the wished plan", () => {
    const lead = buildNetworkLead(app, new Date("2026-12-30T10:00:00Z"));
    expect(lead.source).toBe(NETWORK_LEAD_SOURCE);
    expect(lead.source).toBe("Website — Candidature Network");
    expect(lead.status).toBe("New");
    expect(lead.name).toBe("Youssef Benali");
    expect(lead.notes).toContain("Formule souhaitée : Network Pro");
    expect(lead.notes).toContain("Zones : Casablanca (Quartier 1)");
    expect(lead.notes).toContain("Bonjour");
    expect(lead.created_at).toBe("2026-12-30T10:00:00.000Z");
  });
  it("writes only the columns a visitor may insert", () => {
    expect(Object.keys(buildNetworkLead(app)).sort()).toEqual([
      "created_at",
      "email",
      "name",
      "notes",
      "phone",
      "source",
      "status",
    ]);
  });
  it("an unknown plan is the free tier", () => expect(planLabel("whatever")).toBe("Network"));
});

describe("pricing config", () => {
  it("has the three tiers, Pro recommended, 0 / 299 / 599", () => {
    expect(NETWORK_TIERS.map((t) => [t.key, t.monthlyPriceMad, t.recommended])).toEqual([
      ["network", 0, false],
      ["network_pro", 299, true],
      ["network_elite", 599, false],
    ]);
  });
  it("founders offer: 20 members, -50 %, so Pro 149 and Elite 299", () => {
    expect(FOUNDERS_OFFER.founders_limit).toBe(20);
    expect(FOUNDERS_OFFER.founders_discount).toBe(50);
    expect(foundersPrice(299)).toBe(149);
    expect(foundersPrice(599)).toBe(299);
  });
});
