import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://www.wehome.ma";
const DB = "project.supabase.co";
const PHOTO = `https://${DB}/storage/v1/object/public/property-photos/a.jpg`;

const key = (r: string | { url: string }) =>
  new URL(typeof r === "string" ? r : r.url, ORIGIN).href;

class FakeCache {
  store = new Map<string, Response>();
  match = async (r: string | Request) => this.store.get(key(r))?.clone();
  put = async (r: string | Request, res: Response) => void this.store.set(key(r), res);
  delete = async (r: string | Request) => this.store.delete(key(r));
  keys = async () => [...this.store.keys()].map((url) => ({ url }));
  addAll = async (rs: { url: string }[]) =>
    rs.forEach((r) => this.store.set(key(r), new Response("static")));
}

type Handler = (event: unknown) => void;
let handlers: Record<string, Handler>;
let stores: Map<string, FakeCache>;
let network: ReturnType<typeof vi.fn>;
let pageUrl: string;

const cached = () => [...stores.values()].flatMap((c) => [...c.store.keys()]);

function load() {
  handlers = {};
  stores = new Map();
  pageUrl = `${ORIGIN}/biens`;
  network = vi.fn(async () => new Response("net", { status: 200 }));
  const caches = {
    open: async (n: string) => stores.get(n) ?? stores.set(n, new FakeCache()).get(n)!,
    keys: async () => [...stores.keys()],
    delete: async (n: string) => stores.delete(n),
    match: async (r: string) => {
      for (const c of stores.values()) {
        const hit = await c.match(r);
        if (hit) return hit;
      }
    },
  };
  const self = {
    location: new URL(ORIGIN),
    addEventListener: (type: string, h: Handler) => (handlers[type] = h),
    skipWaiting: async () => {},
    clients: { claim: async () => {}, get: async () => ({ url: pageUrl }) },
  };
  const source = readFileSync(path.join(__dirname, "sw.js"), "utf8")
    .replace('"__VERSION__"', '"v1"')
    .replace("__PRECACHE__", '["/assets/app.js","/offline.html"]')
    .replace('"__SUPABASE_HOST__"', JSON.stringify(DB))
    .replace('"__BASE__"', '"/"');
  class FakeRequest {
    url: string;
    constructor(url: string) {
      this.url = key(url);
    }
  }
  new Function("self", "caches", "fetch", "Request", "Response", source)(
    self,
    caches,
    (...a: unknown[]) => network(...a),
    FakeRequest,
    Response
  );
}

async function lifecycle(type: string, data?: unknown) {
  let done: Promise<unknown> = Promise.resolve();
  handlers[type]({ data, waitUntil: (p: Promise<unknown>) => (done = p) });
  await done;
}

/** Returns the worker's answer, or null when it leaves the request alone. */
async function request(
  url: string,
  init: { method?: string; mode?: string; destination?: string; headers?: HeadersInit } = {}
) {
  let answer: Promise<Response> | null = null;
  handlers.fetch({
    clientId: "c1",
    request: {
      url: key(url),
      method: init.method ?? "GET",
      mode: init.mode ?? "cors",
      destination: init.destination ?? "",
      headers: new Headers(init.headers),
    },
    respondWith: (p: Promise<Response>) => (answer = p),
  });
  return answer ? await (answer as Promise<Response>) : null;
}

describe("service worker", () => {
  beforeEach(async () => {
    load();
    await lifecycle("install");
    await lifecycle("activate");
  });

  it.each([
    "/espace-agent",
    "/espace-agent/login",
    "/espace-agent/dashboard/leads",
    "/Espace-Agent/dashboard",
    "/auth/login",
    "/dashboard/proprietes",
  ])("leaves the private page %s alone", async (p) => {
    expect(await request(p, { mode: "navigate" })).toBeNull();
    expect(cached().filter((u) => u.toLowerCase().includes(p.toLowerCase()))).toEqual([]);
  });

  it("leaves session calls, API reads and form submissions alone", async () => {
    const calls: Parameters<typeof request>[] = [
      [`https://${DB}/rest/v1/agents`, { headers: { authorization: "Bearer x" } }],
      [`https://${DB}/rest/v1/leads`, {}],
      [`https://${DB}/auth/v1/user`, {}],
      [`https://${DB}/storage/v1/object/sign/submission-photos/a.jpg`, { destination: "image" }],
      [PHOTO, { destination: "image", headers: { apikey: "x" } }],
      ["https://crm.wehome.ma/api/v1/properties", {}],
      ["https://crm.wehome.ma/api/v1/submissions", { method: "POST" }],
      ["/contact", { method: "POST" }],
    ];
    for (const [url, init] of calls) expect(await request(url, init)).toBeNull();
    expect(cached()).toEqual([`${ORIGIN}/assets/app.js`, `${ORIGIN}/offline.html`]);
  });

  it("serves public pages from the network and never stores them", async () => {
    expect(await (await request("/biens", { mode: "navigate" }))!.text()).toBe("net");
    expect(cached()).not.toContain(`${ORIGIN}/biens`);
  });

  it("shows the offline page when the network fails", async () => {
    network.mockRejectedValue(new TypeError("offline"));
    expect(await (await request("/biens", { mode: "navigate" }))!.text()).toBe("static");
  });

  it("keeps a listing photo, but not for a page in a private area", async () => {
    pageUrl = `${ORIGIN}/espace-agent/dashboard/biens`;
    await request(PHOTO, { destination: "image" });
    expect(cached()).not.toContain(PHOTO);
    pageUrl = `${ORIGIN}/biens`;
    await request(PHOTO, { destination: "image" });
    await request(PHOTO, { destination: "image" });
    expect(cached()).toContain(PHOTO);
    expect(network).toHaveBeenCalledTimes(2); // once per page, the third from cache
  });

  it("keeps at most 100 photos and refreshes them after 7 days", async () => {
    const photo = (n: number) =>
      request(PHOTO.replace("a.jpg", `${n}.jpg`), { destination: "image" });
    for (let i = 0; i < 105; i++) await photo(i);
    const photos = () => cached().filter((u) => u.includes("property-photos"));
    expect(photos()).toHaveLength(100);
    expect(photos()[0]).toContain("/5.jpg");
    network.mockClear();
    await photo(104);
    expect(network).not.toHaveBeenCalled();
    vi.useFakeTimers({ now: Date.now() + 8 * 86_400_000 });
    await photo(104);
    expect(network).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("clears everything on logout, then restores only the static files", async () => {
    await request(PHOTO, { destination: "image" });
    await lifecycle("message", { type: "LOGOUT" });
    expect(cached()).toEqual([`${ORIGIN}/assets/app.js`, `${ORIGIN}/offline.html`]);
  });

  it("drops the previous version's caches on activation", async () => {
    stores.set("wehome-static-old", new FakeCache());
    await lifecycle("activate");
    expect([...stores.keys()]).not.toContain("wehome-static-old");
  });
});
