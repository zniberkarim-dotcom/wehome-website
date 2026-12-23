import { describe, expect, it, vi } from "vitest";
import { recordView, type ViewEnv } from "./views";

const ID = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
function env(over: Partial<ViewEnv> = {}) {
  const data = new Map<string, string>();
  const send = vi.fn(async () => ({}));
  const e: ViewEnv = {
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) },
    userAgent: "Mozilla/5.0 Chrome/120",
    webdriver: false,
    send,
    ...over,
  };
  return { e, send, data };
}

describe("recordView", () => {
  it("sends one view per listing per session", async () => {
    const { e, send } = env();
    expect(await recordView(ID, e)).toBe(true);
    expect(await recordView(ID, e)).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("skips robots and automated browsers", async () => {
    for (const over of [
      { userAgent: "Googlebot/2.1" },
      { userAgent: "HeadlessChrome/120" },
      { webdriver: true },
    ]) {
      const { e, send } = env(over);
      expect(await recordView(ID, e)).toBe(false);
      expect(send).not.toHaveBeenCalled();
    }
  });
  it("sends only a real listing id", async () => {
    const { e, send } = env();
    expect(await recordView("WHP-123", e)).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
  it("stores nothing but listing ids, and survives a broken storage or a failing call", async () => {
    const { e, data } = env();
    await recordView(ID, e);
    expect([...data.values()].join("")).toBe(JSON.stringify([ID]));
    expect(
      await recordView(
        ID,
        env({
          storage: {
            getItem: () => {
              throw new Error("x");
            },
            setItem: () => undefined,
          },
        }).e
      )
    ).toBe(false);
    expect(
      await recordView(
        ID,
        env({
          send: async () => {
            throw new Error("net");
          },
        }).e
      )
    ).toBe(false);
  });
});
