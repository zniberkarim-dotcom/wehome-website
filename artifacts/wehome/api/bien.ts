import {
  absolutizeDefaultImages,
  API_URL,
  fetchAppHtml,
  injectListingHead,
  listingHead,
  minimalListingPage,
  resolveShareImage,
  type Listing,
} from "./_seo.js";

/**
 * /bien/:id for robots (WhatsApp, Facebook, X, LinkedIn, Google, Bing…): the app's index.html with this listing's title, price, photo and
 * structured data written into <head>. vercel.json sends only robots here (matched on the user-agent); visitors keep getting index.html.
 * An unknown or unpublished id answers 404 with the normal page, so Google drops it instead of keeping a "soft 404".
 * If the listing service is down the robot gets the plain page (status 200), never an error. If index.html cannot be read, it gets a small
 * page with the listing's own tags (title, price, photo, structured data) instead of a 502.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const id = (url.searchParams.get("id") ?? "").trim();
    const origin = url.origin;
    const html = await fetchAppHtml(origin);

    const headers = { "content-type": "text/html; charset=utf-8" };
    const plain = (status: number, cache?: string) =>
      new Response(html ? absolutizeDefaultImages(html) : "Page introuvable", {
        status,
        headers: cache ? { ...headers, "cache-control": cache } : headers,
      });
    if (!/^[A-Za-z0-9-]{3,64}$/.test(id)) return plain(404);
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api/v1/properties/${encodeURIComponent(id)}`, {
        headers: { accept: "application/json" },
      });
    } catch {
      return html ? plain(200, "public, s-maxage=60") : plain(503);
    }
    if (res.status === 404 || res.status === 400) return plain(404, "public, s-maxage=300");
    if (!res.ok) return html ? plain(200, "public, s-maxage=60") : plain(503);
    const listing = ((await res.json()) as { data: Listing }).data;
    const head = listingHead(listing, await resolveShareImage(listing.photos[0]));
    if (!html) {
      return new Response(minimalListingPage(head), {
        status: 200,
        headers: { ...headers, "cache-control": "public, s-maxage=60" },
      });
    }
    return new Response(injectListingHead(absolutizeDefaultImages(html), head), {
      status: 200,
      // Five minutes at the edge, then a stale copy is served while a fresh one is fetched: a price change shows up quickly.
      headers: { ...headers, "cache-control": "public, s-maxage=300, stale-while-revalidate=3600" },
    });
  },
};
