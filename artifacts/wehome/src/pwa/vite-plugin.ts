import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin, ResolvedConfig } from "vite";

/** Public files the app needs offline, besides the built JS, CSS and fonts. */
const STATIC_FILES = [
  "offline.html",
  "site.webmanifest",
  "favicon.ico",
  "favicon.svg",
  "wehome-icon-180.png",
  "wehome-icon-192.png",
  "wehome-icon-512.png",
  "wehome-icon-maskable-512.png",
  "images/wehome-logo.webp",
];

/** Writes dist/sw.js from src/pwa/sw.js. The version changes when any input does. */
export function serviceWorker(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "wehome-service-worker",
    apply: "build",
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle(_options, bundle) {
      const template = readFileSync(path.join(config.root, "src/pwa/sw.js"), "utf8");
      const built = Object.keys(bundle).filter((f) => /\.(js|css|woff2?)$/.test(f));
      const precache = [...built, ...STATIC_FILES].map((f) => config.base + f);
      const hash = createHash("sha256").update(template).update(precache.join());
      for (const f of STATIC_FILES) hash.update(readFileSync(path.join(config.publicDir, f)));
      const supabaseUrl = config.env.VITE_SUPABASE_URL as string | undefined;
      const source = template
        .replace('"__VERSION__"', JSON.stringify(hash.digest("hex").slice(0, 12)))
        .replace("__PRECACHE__", JSON.stringify(precache))
        .replace(
          '"__SUPABASE_HOST__"',
          JSON.stringify(supabaseUrl ? new URL(supabaseUrl).host : "")
        )
        .replace('"__BASE__"', JSON.stringify(config.base));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}
