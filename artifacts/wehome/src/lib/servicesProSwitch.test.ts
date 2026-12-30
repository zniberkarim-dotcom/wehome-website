import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { SERVICES_PRO_ENABLED } from "./features";
import { PAGES, pagesFor, servicesProRedirect } from "../../api/_pages";
import { buildSitemap, staticPagesFor } from "../../api/_seo";
import api from "../../api/page";

const here = new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const read = (rel: string) => readFileSync(join(here, rel), "utf8");
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx$/.test(f) ? [p] : [];
  });
}

describe("Services Pro switch off", () => {
  it("the switch is off while we do not sell the packs", () => {
    expect(SERVICES_PRO_ENABLED).toBe(false);
  });

  it("no page links to /services-pro unless it is behind the switch", () => {
    const linking = sources(join(here, "..")).filter((f) => /["'`]\/services(-pro)?["'`]/.test(readFileSync(f, "utf8")));
    const names = linking.map((f) => f.replace(/\\/g, "/").split("/src/")[1]).sort();
    // App.tsx (the routes, redirected while off) and RouteMeta.tsx (a title map) name the path but are not links; BeforeAfter is not on the page
    // while off (next test). Anything else naming it would be a new link: guard it with the switch, then add it here.
    expect(names).toEqual(["App.tsx", "components/RouteMeta.tsx", "components/home/BeforeAfter.tsx", "components/layout/Footer.tsx", "pages/publier.tsx"].sort());
    for (const f of ["components/layout/Footer.tsx", "pages/publier.tsx"]) {
      const src = read(`../${f}`);
      expect(src, f).toContain("SERVICES_PRO_ENABLED");
      // every link sits inside a SERVICES_PRO_ENABLED && (…) block
      const links = src.split('href="/services-pro"').length - 1;
      const guarded = src.split(/SERVICES_PRO_ENABLED && \(/).length - 1;
      expect(guarded, f).toBeGreaterThanOrEqual(links);
    }
  });

  it("the Avant / Après block is behind the switch on the home page", () => {
    expect(read("../pages/home.tsx")).toContain("{SERVICES_PRO_ENABLED && <BeforeAfter />}");
  });

  it("the app sends visitors of /services-pro and /services to /publier", () => {
    const app = read("../App.tsx");
    expect(app).toContain('path="/services-pro" component={SERVICES_PRO_ENABLED ? ServicesProPage : ToPublier}');
    expect(app).toContain('path="/services" component={SERVICES_PRO_ENABLED ? ServicesProPage : ToPublier}');
  });

  it("the page leaves the sitemap and the page list", () => {
    const xml = buildSitemap([], "2026-12-30", staticPagesFor(false));
    expect(xml).not.toContain("/services-pro");
    expect(xml).toContain("/publier");
    expect(Object.keys(pagesFor(false))).not.toContain("/services-pro");
    // the real wiring follows the switch
    expect(buildSitemap([], "2026-12-30")).not.toContain("/services-pro");
    expect(Object.keys(PAGES)).not.toContain("/services-pro");
  });

  it("answers a temporary redirect (never 301) to /publier, for both addresses", () => {
    for (const path of ["/services-pro", "/services"]) {
      const res = servicesProRedirect(path, false)!;
      expect(res.status, path).toBe(307);
      expect(res.headers.get("location"), path).toBe("/publier");
    }
    expect(servicesProRedirect("/contact", false)).toBeNull();
    expect(servicesProRedirect(null, false)).toBeNull();
  });

  it("the server function redirects, whoever asks (no app html needed)", async () => {
    for (const path of ["/services-pro", "/services"]) {
      const res = await api.fetch(new Request(`https://www.wehome.ma/api/page?path=${path}`, { headers: { "user-agent": "Mozilla/5.0" } }));
      expect(res.status, path).toBe(307);
      expect(res.headers.get("location")).toBe("/publier");
    }
  });

  it("vercel.json sends /services-pro and /services to that function for every visitor (no user-agent condition)", () => {
    const rewrites = JSON.parse(read("../../vercel.json")).rewrites as { source: string; destination: string; has?: unknown }[];
    const first = rewrites.find((r) => /services/.test(r.source));
    expect(first?.source).toBe("/:first(services-pro|services)");
    expect(first?.destination).toBe("/api/page?path=/:first");
    expect(first?.has).toBeUndefined();
    // and no earlier rule takes them to index.html or to the robots-only rule
    const i = rewrites.indexOf(first!);
    expect(rewrites.slice(0, i).some((r) => /services/.test(r.source))).toBe(false);
  });
});

describe("Services Pro switch on", () => {
  it("brings the page back to the sitemap and the page list, and stops redirecting", () => {
    expect(staticPagesFor(true)).toContain("/services-pro");
    expect(buildSitemap([], "2026-12-30", staticPagesFor(true))).toContain("/services-pro");
    expect(Object.keys(pagesFor(true))).toContain("/services-pro");
    expect(servicesProRedirect("/services-pro", true)).toBeNull();
  });
});
