/* WeHome service worker. The build fills in the four __NAMES__ (vite.config.ts).
 *
 * It is an allowlist: a request it does not recognise goes to the network as if
 * there were no service worker. So nothing with a session, no API or Supabase
 * data call, no form submission and no private page can end up in a cache.
 */
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const SUPABASE_HOST = "__SUPABASE_HOST__";
const BASE = "__BASE__";

const STATIC = `wehome-static-${VERSION}`;
const FONTS = `wehome-fonts-${VERSION}`;
const PHOTOS = `wehome-photos-${VERSION}`;
const OFFLINE = `${BASE}offline.html`;
const MAX_PHOTOS = 100;
const PHOTO_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const STAMP = "x-sw-cached-at";

/** Signed-in areas and sign-in pages: never touched. */
const PRIVATE = ["/espace-agent", "/auth", "/dashboard"];
const isPrivate = (pathname) => {
  const p = pathname.toLowerCase();
  return PRIVATE.some((x) => p === x || p.startsWith(`${x}/`));
};

const precache = async () => {
  const cache = await caches.open(STATIC);
  await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" })));
};

const dropCaches = async (keep) => {
  const names = await caches.keys();
  await Promise.all(names.filter((n) => !keep.includes(n)).map((n) => caches.delete(n)));
};

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(dropCaches([STATIC, FONTS, PHOTOS]).then(() => self.clients.claim()));
});

/** Sent on logout: everything goes, then the public static files come back. */
self.addEventListener("message", (event) => {
  if (event.data?.type === "LOGOUT") event.waitUntil(dropCaches([]).then(precache));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.headers.has("authorization") || request.headers.has("apikey")) return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (isPrivate(url.pathname)) return;
    if (request.mode === "navigate") {
      // Always the network: a public page is never served stale.
      event.respondWith(
        fetch(request).catch(async () => (await caches.match(OFFLINE)) ?? Response.error())
      );
    } else if (!url.search && PRECACHE.includes(url.pathname)) {
      event.respondWith(caches.match(url.pathname).then((hit) => hit ?? fetch(request)));
    }
    return;
  }

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(font(request));
  } else if (isListingPhoto(request, url)) {
    event.respondWith(photo(event));
  }
});

/** Public bucket and stock photos only. Signed (private) URLs do not match. */
function isListingPhoto(request, url) {
  if (request.destination !== "image") return false;
  if (url.hostname === "images.unsplash.com") return true;
  return url.host === SUPABASE_HOST && url.pathname.startsWith("/storage/v1/object/public/");
}

/** A CORS copy, so the cache holds a readable response of known size. */
const publicFetch = (url) => fetch(url, { mode: "cors", credentials: "omit" });

async function font(request) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  try {
    const res = await publicFetch(request.url);
    if (res.ok) await cache.put(request.url, res.clone());
    return res;
  } catch {
    return fetch(request);
  }
}

async function photo(event) {
  const { request } = event;
  // Nothing is kept for a page in a private area, even a public picture.
  const client = event.clientId ? await self.clients.get(event.clientId) : null;
  if (client && isPrivate(new URL(client.url).pathname)) return fetch(request);

  const cache = await caches.open(PHOTOS);
  const hit = await cache.match(request.url);
  if (hit && Date.now() - Number(hit.headers.get(STAMP)) < PHOTO_AGE_MS) return hit;
  if (hit) await cache.delete(request.url);
  try {
    const res = await publicFetch(request.url);
    if (res.ok) {
      const headers = new Headers(res.headers);
      headers.set(STAMP, String(Date.now()));
      await cache.put(request.url, new Response(await res.clone().blob(), { headers }));
      const keys = await cache.keys(); // oldest first
      await Promise.all(keys.slice(0, -MAX_PHOTOS).map((k) => cache.delete(k)));
    }
    return res;
  } catch {
    return fetch(request);
  }
}
