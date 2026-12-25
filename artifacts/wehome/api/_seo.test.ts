import { describe, expect, it } from "vitest";
import {
  absolutizeDefaultImages,
  buildSitemap,
  injectListingHead,
  listingHead,
  priceLabel,
  shareImageUrl,
  slugifyCity,
  type Listing,
} from "./_seo";

const INDEX = `<!DOCTYPE html><html><head>
<title>WeHome - Agence Immobilière Hybride au Maroc</title>
<meta name="description" content="Générique" />
<meta property="og:title" content="WeHome - Agence" />
<meta property="og:image" content="/og-image.png" />
<meta name="twitter:image" content="/og-image.png" />
</head><body><div id="root"></div></body></html>`;

const listing: Listing = {
  id: "41f9aa75-088c-419b-bc0d-5baa97bde02e",
  reference: "WEH-CASA-LOC-APT-0152",
  type: "Appartement",
  transaction: "Location",
  city: "Casablanca",
  neighborhood: "Princesses",
  price: 7000,
  surface: 115,
  chambres: 3,
  sallesDeBains: 2,
  title: "Appartement Princesses",
  description: 'Beau bien </script><b>"x"',
  photos: [
    "https://nvzpcyxmuzfycobppnfi.supabase.co/storage/v1/object/public/property-photos/properties/a/b.jpg",
  ],
  createdAt: "2026-12-17T13:02:17.372+00:00",
};

describe("listingHead", () => {
  it("gives the listing its own title, price and an absolute photo", () => {
    const h = listingHead(listing);
    expect(h.title).toContain("Appartement Princesses");
    expect(h.title).toContain("7 000 MAD/mois");
    expect(h.description).toContain("À louer");
    expect(h.image).toMatch(/^https:\/\/nvzpcyxmuzfycobppnfi\.supabase\.co\/storage\/v1\/render\/image\/public\//);
    expect(h.url).toBe("https://www.wehome.ma/bien/41f9aa75-088c-419b-bc0d-5baa97bde02e");
  });
  it("cannot close the JSON-LD script from inside a description", () => {
    expect(listingHead(listing).jsonLd).not.toContain("</script>");
  });
  it("describes the offer in MAD", () => {
    const ld = JSON.parse(listingHead(listing).jsonLd);
    expect(ld["@type"]).toBe("RealEstateListing");
    expect(ld.offers.priceCurrency).toBe("MAD");
    expect(ld.offers.price).toBe(7000);
  });
  it("omits the offer when there is no price", () => {
    const ld = JSON.parse(listingHead({ ...listing, price: null }).jsonLd);
    expect(ld.offers).toBeUndefined();
  });
});

describe("injectListingHead", () => {
  const out = injectListingHead(INDEX, listingHead(listing));
  it("replaces the generic tags", () => {
    expect(out).toContain("<title>Appartement Princesses");
    expect(out).not.toContain("Générique");
    expect(out.match(/property="og:title"/g)).toHaveLength(1);
    expect(out).toContain('<meta property="og:url"');
    expect(out).toContain('rel="canonical"');
    expect(out).toContain("application/ld+json");
  });
  it("escapes quotes in the description attribute", () => {
    expect(out).toContain("&quot;x&quot;");
  });
  it("leaves the app untouched", () => {
    expect(out).toContain('<div id="root"></div>');
  });
});

describe("images and prices", () => {
  it("makes the default share image absolute", () => {
    expect(absolutizeDefaultImages(INDEX)).toContain('content="https://www.wehome.ma/og-image.png"');
  });
  it("falls back to the site picture without a photo", () => {
    expect(shareImageUrl(undefined)).toBe("https://www.wehome.ma/og-image.png");
  });
  it("formats a sale price", () => {
    expect(priceLabel({ price: 2500000, transaction: "Vente" })).toBe("2 500 000 MAD");
  });
});

describe("buildSitemap", () => {
  const xml = buildSitemap([listing, { ...listing, id: "x2", transaction: "Vente" }], "2026-12-25");
  it("lists published listings with absolute URLs", () => {
    expect(xml).toContain("<loc>https://www.wehome.ma/bien/41f9aa75-088c-419b-bc0d-5baa97bde02e</loc>");
    expect(xml).toContain("<lastmod>2026-12-17</lastmod>");
  });
  it("lists a city page only where there is a listing", () => {
    expect(xml).toContain("https://www.wehome.ma/louer/casablanca");
    expect(xml).toContain("https://www.wehome.ma/acheter/casablanca");
    expect(xml).not.toContain("/louer/rabat");
  });
  it("is valid-looking XML and keeps private pages out", () => {
    expect(xml.startsWith("<?xml")).toBe(true);
    expect(xml).not.toContain("/dashboard");
  });
  it("slugifies accents", () => {
    expect(slugifyCity("Tétouan")).toBe("tetouan");
  });
});
