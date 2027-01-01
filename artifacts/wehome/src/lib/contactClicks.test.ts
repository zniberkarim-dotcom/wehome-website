import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { recordContact, type ContactEnv } from "./contactClicks";

const ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
function env(over: Partial<ContactEnv> = {}) {
  const data = new Map<string, string>();
  const send = vi.fn(async () => ({}));
  const e: ContactEnv = {
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) },
    userAgent: "Mozilla/5.0 Chrome/120",
    webdriver: false,
    send,
    ...over,
  };
  return { e, send, data };
}

describe("recordContact", () => {
  it("counts one click per listing and kind per session, and each kind separately", async () => {
    const { e, send } = env();
    expect(await recordContact(ID, "whatsapp", e)).toBe(true);
    expect(await recordContact(ID, "whatsapp", e)).toBe(false);
    expect(await recordContact(ID, "call", e)).toBe(true);
    expect(await recordContact(ID, "visit", e)).toBe(true);
    expect(send).toHaveBeenCalledTimes(3);
    expect(send).toHaveBeenCalledWith(ID, "call");
  });
  it("ignores robots and automated browsers", async () => {
    for (const over of [{ userAgent: "Googlebot/2.1" }, { userAgent: "HeadlessChrome/120" }, { webdriver: true }]) {
      const { e, send } = env(over);
      expect(await recordContact(ID, "whatsapp", e)).toBe(false);
      expect(send).not.toHaveBeenCalled();
    }
  });
  it("sends only a real listing id and a known kind", async () => {
    const { e, send } = env();
    expect(await recordContact("WHP-123", "call", e)).toBe(false);
    expect(await recordContact(ID, "email" as never, e)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
  it("stores nothing about the visitor: the session only remembers listing id and kind", async () => {
    const { e, data } = env();
    await recordContact(ID, "call", e);
    expect(JSON.parse(data.get("wh:contacted")!)).toEqual([`${ID}:call`]);
  });
  it("never throws, even when the call fails", async () => {
    const { e } = env({ send: async () => { throw new Error("offline"); } });
    expect(await recordContact(ID, "call", e)).toBe(false);
  });
  it("the listing page counts its WhatsApp and call links and the visit request", () => {
    const bien = read("../pages/bien.tsx");
    expect(bien).toContain('trackContact("whatsapp")');
    expect(bien).toContain('trackContact("call")');
    expect(bien).toContain('trackContact("visit")');
    expect(read("../components/biens/MobileContactBar.tsx")).toContain("onWhatsApp");
  });
});
