import { describe, expect, it } from "vitest";
import { firstOnline, heroObjectPosition, heroSrcSet, HERO_PHOTOS, HERO_WIDTHS, type HeroPhoto } from "./heroPhotos";
import { existsSync, readFileSync } from "node:fs";

const A: HeroPhoto = { reference: "WEH-A", slug: "a", focal: { x: 58, y: 37 } };
const B: HeroPhoto = { reference: "WEH-B", slug: "b", focal: { x: 50, y: 50 } };

describe("the photo that opens the site", () => {
  it("is the first one whose home is online", () => {
    expect(firstOnline([A, B], new Set(["WEH-A", "WEH-B"]))).toBe(A);
    expect(firstOnline([A, B], new Set(["WEH-B"]))).toBe(B);
  });
  it("is none when no home is online: the page stays on a plain background", () => {
    expect(firstOnline([A, B], new Set())).toBeNull();
    expect(firstOnline([], new Set(["WEH-A"]))).toBeNull();
  });
  it("lists the living room open on the mosque first", () => {
    expect(HERO_PHOTOS[0].reference).toBe("WEH-CASA-LOC-APT-0013");
  });
  it("every file of every photo exists, and index.html asks for the first one", () => {
    for (const p of HERO_PHOTOS) {
      for (const w of HERO_WIDTHS.portrait) expect(existsSync(`public/images/home/${p.slug}-p-${w}.webp`)).toBe(true);
      for (const w of HERO_WIDTHS.landscape) expect(existsSync(`public/images/home/${p.slug}-l-${w}.webp`)).toBe(true);
    }
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain(HERO_PHOTOS[0].slug);
    expect(html).not.toMatch(/unsplash/i);
  });
  it("gives a srcset per shape, and crops a wide band around the focal height", () => {
    expect(heroSrcSet(A, "portrait")).toContain("a-p-640.webp 640w");
    expect(heroSrcSet(A, "landscape")).toContain("a-l-1792.webp 1792w");
    expect(heroObjectPosition(A, "portrait")).toBe("58% 37%");
    expect(heroObjectPosition(A, "landscape")).toBe("58% 50%");
  });
});
