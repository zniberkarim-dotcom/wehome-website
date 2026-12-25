/**
 * What search engines and link previews (WhatsApp, Facebook, X, LinkedIn…) need to see without running JavaScript.
 * Pure functions, no network: the three functions in this folder (bien, sitemap, not-found) call them, and they are tested in seo.test.ts.
 *
 * The site is a single-page app: every address returns the same index.html and the browser draws the page. A robot that does not run
 * JavaScript therefore saw the home page's title and picture on every listing. The functions here return the same index.html with
 * the listing's own tags written into its <head>; the visitor's page, drawn by the app afterwards, is unchanged.
 */

export const SITE_URL = "https://www.wehome.ma";
export const API_URL = "https://crm.wehome.ma";
const STORAGE_HOST = "nvzpcyxmuzfycobppnfi.supabase.co";

/** The part of the public listing API that this folder reads. */
export interface Listing {
  id: string | null;
  reference: string;
  type: string | null;
  transaction: string | null;
  city: string | null;
  neighborhood: string | null;
  price: number | null;
  priceKind?: "sale" | "rental";
  surface: number | null;
  surfaceConstruite?: number | null;
  chambres: number | null;
  sallesDeBains: number | null;
  title: string | null;
  description: string | null;
  photos: string[];
  status?: string | null;
  createdAt?: string | null;
}

const clean = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim();

/** Same rule as src/lib/displayTitle.ts (kept in step by hand: this folder cannot import from src/). */
export function listingTitle(p: Pick<Listing, "title" | "type" | "neighborhood" | "city">): string {
  const own = clean(p.title);
  if (own) return own;
  const type = clean(p.type) || "Bien";
  const where = [clean(p.neighborhood), clean(p.city)]
    .filter((x, i, a) => x && a.indexOf(x) === i)
    .join(", ");
  return where ? `${type} à ${where}` : type;
}

/** The app's index.html from the same deployment, or "" when it cannot be read (or is not the app: a protected preview answers with a login page). */
export async function fetchAppHtml(origin: string): Promise<string> {
  try {
    const res = await fetch(`${origin}/index.html`, { headers: { accept: "text/html" } });
    const html = res.ok ? await res.text() : "";
    return html.includes('id="root"') ? html : "";
  } catch {
    return "";
  }
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** "7 000 MAD/mois" or "2 500 000 MAD". Spaces are plain so WhatsApp does not show odd characters. */
export function priceLabel(p: Pick<Listing, "price" | "transaction">): string {
  if (!p.price || p.price <= 0) return "";
  const n = String(Math.round(p.price)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return p.transaction === "Location" ? `${n} MAD/mois` : `${n} MAD`;
}

/** A photo as a robot can fetch it: absolute, 1200×630, JPEG (the storage serves the original format to clients that do not ask for WebP). */
export function shareImageUrl(url: string | undefined): string {
  if (!url) return `${SITE_URL}/og-image.png`;
  try {
    const u = new URL(url, SITE_URL);
    if (u.hostname === STORAGE_HOST && u.pathname.includes("/storage/v1/object/public/")) {
      u.pathname = u.pathname.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/");
      u.search = "?width=1200&height=630&resize=cover&quality=75";
    }
    return u.toString();
  } catch {
    return `${SITE_URL}/og-image.png`;
  }
}

export interface ListingHead {
  title: string;
  description: string;
  url: string;
  image: string;
  jsonLd: string;
}

export function listingHead(p: Listing): ListingHead {
  const name = listingTitle(p);
  const where = [clean(p.neighborhood), clean(p.city)].filter(Boolean).join(", ");
  const rent = p.transaction === "Location";
  const price = priceLabel(p);
  const surface = (p.surfaceConstruite ?? 0) > 0 ? p.surfaceConstruite! : (p.surface ?? 0);
  const facts = [
    price,
    surface > 0 ? `${surface} m²` : "",
    p.chambres && p.chambres > 0 ? `${p.chambres} chambre${p.chambres > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
  const lead = `${name}${where && !name.includes(clean(p.neighborhood)) ? ` — ${where}` : ""}`;
  const title = `${lead}${price ? ` — ${price}` : ""} | WeHome`;
  const own = clean(p.description);
  const description = [
    `${rent ? "À louer" : "À vendre"} : ${lead}.`,
    facts.length ? `${facts.join(" · ")}.` : "",
    own ? (own.length > 150 ? `${own.slice(0, 147).trimEnd()}…` : own) : "",
  ]
    .filter(Boolean)
    .join(" ");
  const url = `${SITE_URL}/bien/${p.id ?? p.reference}`;
  const images = p.photos.slice(0, 5).map(shareImageUrl);

  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name,
    description: own || description,
    url,
    image: images,
    ...(p.createdAt ? { datePosted: p.createdAt } : {}),
    about: {
      "@type": "Accommodation",
      name: clean(p.type) || "Bien",
      ...(surface > 0 ? { floorSize: { "@type": "QuantitativeValue", value: surface, unitCode: "MTK" } } : {}),
      ...(p.chambres && p.chambres > 0 ? { numberOfBedrooms: p.chambres } : {}),
      ...(p.sallesDeBains && p.sallesDeBains > 0 ? { numberOfBathroomsTotal: p.sallesDeBains } : {}),
      address: {
        "@type": "PostalAddress",
        ...(clean(p.neighborhood) ? { streetAddress: clean(p.neighborhood) } : {}),
        ...(clean(p.city) ? { addressLocality: clean(p.city) } : {}),
        addressCountry: "MA",
      },
    },
    ...(p.price && p.price > 0
      ? {
          offers: {
            "@type": "Offer",
            price: Math.round(p.price),
            priceCurrency: "MAD",
            availability:
              p.status && p.status !== "Disponible" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
            url,
          },
        }
      : {}),
  };
  // "<" in the JSON would let a description close the script tag early.
  const jsonLd = JSON.stringify(ld).replace(/</g, "\\u003c");
  return { title, description, url, image: images[0] ?? `${SITE_URL}/og-image.png`, jsonLd };
}

function setMeta(html: string, attr: "name" | "property", key: string, value: string): string {
  const tag = `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`;
  const re = new RegExp(`<meta\\s+${attr}="${key.replace(/[.:]/g, "\\$&")}"[^>]*?/?>`, "i");
  if (re.test(html)) return html.replace(re, () => tag);
  return html.replace("</head>", () => `    ${tag}\n  </head>`);
}

/** Writes a listing's tags into the app's index.html. Everything else in the file (scripts, styles) is untouched. */
export function injectListingHead(html: string, head: ListingHead): string {
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(head.title)}</title>`);
  out = setMeta(out, "name", "description", head.description);
  out = setMeta(out, "property", "og:type", "website");
  out = setMeta(out, "property", "og:title", head.title);
  out = setMeta(out, "property", "og:description", head.description);
  out = setMeta(out, "property", "og:url", head.url);
  out = setMeta(out, "property", "og:image", head.image);
  out = setMeta(out, "name", "twitter:title", head.title);
  out = setMeta(out, "name", "twitter:description", head.description);
  out = setMeta(out, "name", "twitter:image", head.image);
  const extra = [
    `<link rel="canonical" href="${escapeHtml(head.url)}" />`,
    `<script type="application/ld+json">${head.jsonLd}</script>`,
  ].join("\n    ");
  return out.replace("</head>", () => `    ${extra}\n  </head>`);
}

/** Pages with no listing of their own: only make the share picture absolute (a relative og:image is ignored by some previews). */
export function absolutizeDefaultImages(html: string): string {
  return html.replace(/(<meta\s+(?:property="og:image"|name="twitter:image")\s+content=")(\/[^"]*)(")/gi, (_m, a, path, c) => `${a}${SITE_URL}${path}${c}`);
}

// ── Sitemap ─────────────────────────────────────────────────────────────────

/** Public pages worth indexing. Account, dashboard, forms' success states and redirects are left out on purpose. */
export const STATIC_PAGES = [
  "/",
  "/biens",
  "/acheter",
  "/louer",
  "/estimer",
  "/publier",
  "/financement",
  "/network",
  "/a-propos",
  "/contact",
  "/partenaires",
  "/services-pro",
  "/weoffice",
  "/agents",
  "/mentions-legales",
  "/conditions",
  "/confidentialite",
  "/cookies",
];

export function slugifyCity(city: string): string {
  return city
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const day = (iso?: string | null) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : undefined);

export function buildSitemap(listings: Listing[], today = new Date().toISOString().slice(0, 10)): string {
  const urls: { loc: string; lastmod?: string; priority: string }[] = [];
  for (const path of STATIC_PAGES) {
    urls.push({ loc: `${SITE_URL}${path}`, lastmod: today, priority: path === "/" ? "1.0" : "0.6" });
  }
  // City pages only for cities that have something to show: an empty page is a dead end for Google too.
  const seen = new Set<string>();
  for (const p of listings) {
    const c = clean(p.city);
    if (!c) continue;
    const base = p.transaction === "Location" ? "louer" : "acheter";
    const key = `${base}/${slugifyCity(c)}`;
    if (!slugifyCity(c) || seen.has(key)) continue;
    seen.add(key);
    urls.push({ loc: `${SITE_URL}/${key}`, lastmod: today, priority: "0.7" });
  }
  for (const p of listings) {
    urls.push({ loc: `${SITE_URL}/bien/${p.id ?? p.reference}`, lastmod: day(p.createdAt) ?? today, priority: "0.8" });
  }
  const body = urls
    .map(
      (u) =>
        `  <url><loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<priority>${u.priority}</priority></url>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
