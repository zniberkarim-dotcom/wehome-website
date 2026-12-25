import { absolutizeDefaultImages } from "./_seo.js";

/**
 * Any address the site does not have (vercel.json sends it here after all real routes): the app's page, which draws "Page introuvable",
 * but with the 404 status so Google and link checkers see that the address does not exist.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const html = await fetch(`${new URL(request.url).origin}/index.html`, { headers: { accept: "text/html" } })
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => "");
    return new Response(html ? absolutizeDefaultImages(html) : "Page introuvable", {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, s-maxage=300" },
    });
  },
};
