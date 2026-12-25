import { absolutizeDefaultImages, API_URL, injectListingHead, listingHead, type Listing } from "./_seo.js";

/**
 * /bien/:id for robots (WhatsApp, Facebook, X, LinkedIn, Google, Bing…): the app's index.html with this listing's title, price, photo and
 * structured data written into <head>. vercel.json sends only robots here (matched on the user-agent); visitors keep getting index.html.
 * An unknown or unpublished id answers 404 with the normal page, so Google drops it instead of keeping a "soft 404".
 * If the listing service is down the robot gets the plain page (status 200), never an error.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const id = (url.searchParams.get("id") ?? "").trim();
    const origin = url.origin;
    const html = await fetch(`${origin}/index.html`, { headers: { accept: "text/html" } })
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => "");
    if (!html) return new Response("Service indisponible", { status: 502 });

    const headers = { "content-type": "text/html; charset=utf-8" };
    if (!/^[A-Za-z0-9-]{3,64}$/.test(id)) {
      return new Response(absolutizeDefaultImages(html), { status: 404, headers });
    }
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api/v1/properties/${encodeURIComponent(id)}`, {
        headers: { accept: "application/json" },
      });
    } catch {
      return new Response(absolutizeDefaultImages(html), { status: 200, headers: { ...headers, "cache-control": "public, s-maxage=60" } });
    }
    if (res.status === 404 || res.status === 400) {
      return new Response(absolutizeDefaultImages(html), { status: 404, headers: { ...headers, "cache-control": "public, s-maxage=300" } });
    }
    if (!res.ok) {
      return new Response(absolutizeDefaultImages(html), { status: 200, headers: { ...headers, "cache-control": "public, s-maxage=60" } });
    }
    const listing = ((await res.json()) as { data: Listing }).data;
    return new Response(injectListingHead(absolutizeDefaultImages(html), listingHead(listing)), {
      status: 200,
      // Five minutes at the edge, then a stale copy is served while a fresh one is fetched: a price change shows up quickly.
      headers: { ...headers, "cache-control": "public, s-maxage=300, stale-while-revalidate=3600" },
    });
  },
};
