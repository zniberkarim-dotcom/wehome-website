import { describe, expect, it } from "vitest";
import {
  absolutizeDefaultImages,
  buildSitemap,
  injectListingHead,
  listingHead,
  minimalListingPage,
  resolveShareImage,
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
  it("lists the land page only when at least one plot is online", () => {
    expect(xml).not.toContain("https://www.wehome.ma/terrains");
    const plot = { ...listing, id: "p1", reference: "WEH-CASA-VENTE-TER-0040", type: "Terrain", transaction: "Vente" };
    expect(buildSitemap([listing, plot], "2026-12-25")).toContain("<loc>https://www.wehome.ma/terrains</loc>");
    expect(buildSitemap([listing, { ...plot, type: "Terrain industriel" }], "2026-12-25")).toContain("<loc>https://www.wehome.ma/terrains</loc>");
    expect(buildSitemap([], "2026-12-25")).not.toContain("/terrains");
  });
  it("slugifies accents", () => {
    expect(slugifyCity("Tétouan")).toBe("tetouan");
  });
});

describe("listingHead for a plot", () => {
  const plot: Listing = {
    ...listing,
    id: "p1",
    reference: "WEH-CASA-VENTE-TER-0040",
    type: "Terrain",
    transaction: "Vente",
    price: 2500000,
    surface: null,
    surfaceConstruite: null,
    surfaceTerrain: 500,
    chambres: 2,
    sallesDeBains: 1,
    title: null,
    description: null,
  };
  it("gives the land surface and never rooms, in the text and in the structured data", () => {
    const head = listingHead(plot);
    expect(head.description).toContain("500 m²");
    expect(head.description).not.toMatch(/chambre/);
    expect(head.jsonLd).not.toMatch(/numberOfBedrooms|numberOfBathrooms/);
  });
});

describe("resolveShareImage", () => {
  const photo = "https://nvzpcyxmuzfycobppnfi.supabase.co/storage/v1/object/public/property-photos/properties/a/b.jpg";
  const reply = (status: number, type = "image/jpeg") => (async () => new Response("x", { status, headers: { "content-type": type } })) as unknown as typeof fetch;
  it("uses the resized copy when the storage answers 200 with an image", async () => {
    expect(await resolveShareImage(photo, reply(200))).toContain("/storage/v1/render/image/public/");
  });
  it("uses the original photo when the resizer refuses (plan change, 403, 404, 5xx)", async () => {
    for (const status of [400, 403, 404, 500]) expect(await resolveShareImage(photo, reply(status))).toBe(photo);
  });
  it("uses the original photo when the answer is not an image", async () => {
    expect(await resolveShareImage(photo, reply(200, "text/html"))).toBe(photo);
  });
  it("uses the original photo when the request fails or times out", async () => {
    const boom = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
    expect(await resolveShareImage(photo, boom)).toBe(photo);
  });
  it("leaves a photo that is not in the storage alone, and falls back to the site picture without a photo", async () => {
    expect(await resolveShareImage("https://example.com/p.jpg", reply(500))).toBe("https://example.com/p.jpg");
    expect(await resolveShareImage(undefined, reply(200))).toBe("https://www.wehome.ma/og-image.png");
  });
  it("lists the photos as stored in the structured data, and the chosen picture first", () => {
    const ld = JSON.parse(listingHead({ ...listing, photos: [photo, photo.replace("b.jpg", "c.jpg")] }, photo).jsonLd);
    expect(ld.image).toEqual([photo, photo.replace("b.jpg", "c.jpg")]);
  });
});

describe("minimalListingPage", () => {
  const page = minimalListingPage(listingHead(listing, "https://example.com/p.jpg"));
  it("carries the listing's own tags when index.html cannot be read", () => {
    expect(page).toContain("<title>Appartement Princesses");
    expect(page).toContain('property="og:image" content="https://example.com/p.jpg"');
    expect(page).toContain("application/ld+json");
    expect(page).toContain('rel="canonical"');
    expect(page).toContain("/bien/41f9aa75-088c-419b-bc0d-5baa97bde02e");
  });
});
