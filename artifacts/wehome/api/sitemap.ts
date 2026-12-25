import { API_URL, buildSitemap, type Listing } from "./_seo.js";

/** /sitemap.xml: the fixed public pages, the cities that have listings, and every published listing (read from the public API each hour). */
export default {
  async fetch(): Promise<Response> {
    let listings: Listing[] = [];
    try {
      const res = await fetch(`${API_URL}/api/v1/properties?limit=500`, { headers: { accept: "application/json" } });
      if (res.ok) listings = ((await res.json()) as { data: Listing[] }).data ?? [];
    } catch {
      // The sitemap still lists the fixed pages; Google retries tomorrow.
    }
    return new Response(buildSitemap(listings), {
      status: 200,
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  },
};
