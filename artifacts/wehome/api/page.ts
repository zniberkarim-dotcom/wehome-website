import { API_URL, absolutizeDefaultImages, fetchAppHtml, injectListingHead, SITE_URL, type Listing } from "./_seo.js";
import {
  PAGES,
  PLACES_URL,
  listingsOfPlace,
  pickBestPlace,
  placeHead,
  renderPage,
  servicesProRedirect,
  staticHead,
  type Kind,
  type PlaceRow,
} from "./_pages.js";

/**
 * The public pages of the site for the first byte of HTML: each gets its own title, description, share tags and heading, and the city
 * pages (/acheter/casablanca, /louer/casablanca/maarif) show their real number of listings ("12 biens à louer à Casablanca").
 * vercel.json sends only robots here (matched on the user-agent, like /api/bien): visitors keep getting index.html straight from the CDN, and
 * the app sets the same title, description and heading itself. If the listing service cannot answer, the robot gets the app's own tags and
 * a short cache, never an error.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const origin = url.origin;
    // Services Pro hidden: no need for the app html, answer at once.
    const redirect = servicesProRedirect(url.searchParams.get("path"));
    if (redirect) return redirect;
    const html = absolutizeDefaultImages(await fetchAppHtml(origin));
    const htmlHeaders = { "content-type": "text/html; charset=utf-8" };
    const page = (body: string, status = 200, cache = "public, s-maxage=300, stale-while-revalidate=3600") =>
      new Response(body, { status, headers: { ...htmlHeaders, "cache-control": cache } });
    const plain = (status = 200) => page(html || "Page introuvable", status, "public, s-maxage=60");
    if (!html) return plain(503);

    const asked = url.searchParams.get("path");
    const path = asked === "/services" ? "/services-pro" : asked;
    if (path) {
      const def = PAGES[path];
      return def ? page(renderPage(html, staticHead(path, def)), 200, "public, s-maxage=3600, stale-while-revalidate=86400") : plain();
    }

    const kind: Kind | null = url.searchParams.get("kind") === "louer" ? "Location" : url.searchParams.get("kind") === "acheter" ? "Vente" : null;
    const ville = (url.searchParams.get("ville") ?? "").toLowerCase();
    const quartier = (url.searchParams.get("quartier") ?? "").toLowerCase();
    const ok = (s: string) => /^[a-z0-9-]{1,80}$/.test(s);
    if (!kind || !ok(ville) || (quartier && !ok(quartier))) return plain(404);
    const key = quartier ? `${ville}/${quartier}` : ville;
    const base = kind === "Location" ? "louer" : "acheter";

    let place: PlaceRow | null = null;
    let all: Listing[] = [];
    try {
      const get = async <T,>(u: string): Promise<T> => {
        const r = await fetch(u, { headers: { accept: "application/json" } });
        if (!r.ok) throw new Error(String(r.status));
        return (await r.json()) as T;
      };
      place = (await get<PlaceRow[]>(PLACES_URL(key, kind)))[0] ?? null;
      if (!place && quartier) {
        const q = new URLSearchParams({ q: quartier.replace(/-/g, " "), city: ville, kind: "quartier", limit: "8" });
        place = pickBestPlace(await get<PlaceRow[]>(`${API_URL}/api/v1/geo/places?${q}`), quartier);
        // A short address: send the visitor and the robots to the real one.
        if (place) {
          return new Response(null, { status: 301, headers: { location: `${SITE_URL}/${base}/${ville}/${place.slug}`, "cache-control": "public, s-maxage=3600" } });
        }
      }
      if (place) all = ((await get<{ data: Listing[] }>(`${API_URL}/api/v1/properties?transaction=${kind}&limit=500`)).data ?? []);
    } catch {
      return plain();
    }

    if (!place) {
      // A place the reference does not know: the app shows its "no result" page, robots are told it is not a page.
      const head = { title: `Biens ${kind === "Location" ? "à louer" : "à vendre"} | WeHome`, description: "Aucun bien trouvé pour ce lieu.", url: `${SITE_URL}/${base}`, image: `${SITE_URL}/og-image.png`, jsonLd: "", noindex: true };
      return page(injectListingHead(html, head), 404, "public, s-maxage=300");
    }
    const listings = listingsOfPlace(all, key, place, kind);
    return page(renderPage(html, placeHead(place.listings, kind, place, key), listings));
  },
};
