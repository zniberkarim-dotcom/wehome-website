import { describe, expect, it } from "vitest";
import fr from "../src/locales/fr.json";
import { META_KEYS } from "../src/components/RouteMeta";
import { cityHeading, listingsOfPlace, noscriptBlock, pickBestPlace, PAGES, placeHead, renderPage, type PlaceRow } from "./_pages.js";
import type { Listing } from "./_seo.js";

const shell = `<!doctype html><html lang="fr"><head><title>WeHome - Agence</title><meta name="description" content="old" /></head><body><div id="root"></div><script type="module" src="/x.js"></script></body></html>`;
const place: PlaceRow = { slug: "casablanca", name: "Casablanca", label: "Casablanca", listings: 12, aliases: ["casa"] };

describe("static page tags", () => {
  it("are the French words of the translation files (the site writes the same ones in the browser)", () => {
    for (const [path, def] of Object.entries(PAGES)) {
      const key = META_KEYS[path];
      if (!key) continue; // /biens, /acheter and /louer set their own tags in the browser (with the real count)
      const meta = (fr.meta as Record<string, { title: string; description: string }>)[key];
      expect(def.title, path).toBe(meta.title);
      expect(def.description, path).toBe(meta.description);
    }
  });
  it("every title and description is a sensible size for a search result", () => {
    for (const [path, def] of Object.entries(PAGES)) {
      expect(def.title.length, path).toBeLessThanOrEqual(75);
      expect(def.description.length, path).toBeLessThanOrEqual(190);
    }
  });
});

describe("city headings", () => {
  it("count the real listings, singular for 0 and 1", () => {
    expect(cityHeading(12, "Location", "Casablanca")).toBe("12 biens à louer à Casablanca");
    expect(cityHeading(1, "Vente", "Rabat")).toBe("1 bien à vendre à Rabat");
    expect(cityHeading(0, "Vente", "Rabat")).toBe("0 bien à vendre à Rabat");
  });
  it("the French translation file gives the same words as the server", () => {
    const b = fr.biens as Record<string, string>;
    expect(b.h1_rent_in_other.replace("{{count}}", "12").replace("{{place}}", "Casablanca")).toBe(cityHeading(12, "Location", "Casablanca"));
    expect(b.h1_sale_in_one.replace("{{count}}", "1").replace("{{place}}", "Rabat")).toBe(cityHeading(1, "Vente", "Rabat"));
  });
});

describe("renderPage", () => {
  it("writes the title, description, share tags, canonical and a no-script heading, keeps the app", () => {
    const html = renderPage(shell, placeHead(12, "Location", place, "casablanca"));
    expect(html).toContain("<title>12 biens à louer à Casablanca | WeHome</title>");
    expect(html).toContain('<meta property="og:title" content="12 biens à louer à Casablanca | WeHome" />');
    expect(html).toContain('<link rel="canonical" href="https://www.wehome.ma/louer/casablanca" />');
    expect(html).toContain("<noscript><main><h1>12 biens à louer à Casablanca</h1>");
    expect(html).toContain('<div id="root"></div><noscript>');
    expect(html).toContain('<script type="module" src="/x.js"></script>');
    expect(html).not.toContain("application/ld+json");
    expect(html).not.toContain('name="robots"');
  });
  it("escapes what comes from the listing service", () => {
    const block = noscriptBlock("<b>x</b>", "a & b", [{ id: "1", type: "Villa", city: "A<B", transaction: "Vente", price: 1000000 } as unknown as Listing]);
    expect(block).not.toContain("<b>x</b>");
    expect(block).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(block).toContain("A&lt;B");
  });
});

describe("places", () => {
  const row = (slug: string, name: string, listings: number, matched_on: string | null) => ({ slug, name, label: name, listings, matched_on });
  it("picks Anfa for the short address /anfa, not the quartier that only mentions it", () => {
    const c = [row("anfa-anfa-superieur", "Anfa / Anfa Supérieur", 2, "anfa"), row("ain-diab-corniche", "Ain Diab / Corniche", 3, "anfa heaven ain diab"), row("casa-anfa", "Casa Anfa", 0, null)];
    expect(pickBestPlace(c, "anfa")?.slug).toBe("anfa-anfa-superieur");
    expect(pickBestPlace([], "anfa")).toBeNull();
  });
  it("lists the listings of a city, or of a quartier by name", () => {
    const all = [
      { id: "1", transaction: "Location", city: "Casablanca", neighborhood: "Maârif" },
      { id: "2", transaction: "Location", city: "Casablanca", neighborhood: "Gauthier" },
      { id: "3", transaction: "Vente", city: "Casablanca", neighborhood: "Maârif" },
      { id: "4", transaction: "Location", city: "Rabat", neighborhood: "Agdal" },
    ] as unknown as Listing[];
    expect(listingsOfPlace(all, "casablanca", place, "Location").map((p) => p.id)).toEqual(["1", "2"]);
    const q: PlaceRow = { slug: "maarif", name: "Maarif", label: "Maarif, Casablanca", listings: 1, aliases: ["maârif"] };
    expect(listingsOfPlace(all, "casablanca/maarif", q, "Location").map((p) => p.id)).toEqual(["1"]);
  });
});
