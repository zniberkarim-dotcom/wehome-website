import { describe, expect, it } from "vitest";
import fr from "../locales/fr.json";
import en from "../locales/en.json";
import zh from "../locales/zh.json";

const flat = (o: unknown, prefix = "", out: Record<string, unknown> = {}): Record<string, unknown> => {
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) flat(v, key, out);
    else out[key] = v;
  }
  return out;
};

describe("translation files", () => {
  const f = flat(fr);
  const keys = Object.keys(f).sort();
  it("have the same keys in French, English and Chinese", () => {
    expect(Object.keys(flat(en)).sort()).toEqual(keys);
    expect(Object.keys(flat(zh)).sort()).toEqual(keys);
  });
  it("keep the same {{placeholders}} in every language", () => {
    const ph = (v: unknown) => JSON.stringify(v).match(/\{\{\w+\}\}/g)?.sort().join(",") ?? "";
    const e = flat(en);
    const z = flat(zh);
    for (const k of keys) {
      expect([k, ph(e[k])]).toEqual([k, ph(f[k])]);
      expect([k, ph(z[k])]).toEqual([k, ph(f[k])]);
    }
  });
});
