import { describe, expect, it } from "vitest";
import { isStoragePhoto, photoProps, resizedPhotoUrl, unsplashSrcSet, unsplashUrl } from "./images";

const PHOTO =
  "https://nvzpcyxmuzfycobppnfi.supabase.co/storage/v1/object/public/property-photos/properties/abc/def.jpg";

describe("resizedPhotoUrl", () => {
  it("asks Storage for a resized copy", () => {
    expect(resizedPhotoUrl(PHOTO, 540)).toBe(
      "https://nvzpcyxmuzfycobppnfi.supabase.co/storage/v1/render/image/public/property-photos/properties/abc/def.jpg?width=540&quality=70"
    );
  });
  it("leaves any other address alone", () => {
    expect(resizedPhotoUrl("/images/properties/1.jpg", 540)).toBe("/images/properties/1.jpg");
    expect(resizedPhotoUrl("https://www.canva.com/design/x/view", 540)).toBe("https://www.canva.com/design/x/view");
  });
  it("recognises only public Storage objects", () => {
    expect(isStoragePhoto(PHOTO)).toBe(true);
    expect(isStoragePhoto("https://example.com/storage/v1/object/public/a.jpg")).toBe(false);
  });
});

describe("photoProps", () => {
  it("gives a srcSet with every width and a middle-size default", () => {
    const p = photoProps(PHOTO, "card");
    expect(p.src).toContain("width=540");
    expect(p.srcSet?.split(", ")).toHaveLength(3);
    expect(p.srcSet).toContain("width=360&quality=70 360w");
    expect(p.sizes).toContain("100vw");
  });
  it("gives a plain src for a photo that is not in Storage", () => {
    expect(photoProps("/images/x.jpg", "gallery")).toEqual({ src: "/images/x.jpg" });
  });
});

describe("unsplash", () => {
  const U = "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1920&q=80";
  it("sets width, quality and automatic format", () => {
    const u = new URL(unsplashUrl(U, 640));
    expect(u.searchParams.get("w")).toBe("640");
    expect(u.searchParams.get("q")).toBe("70");
    expect(u.searchParams.get("auto")).toBe("format");
  });
  it("builds a srcSet", () => {
    expect(unsplashSrcSet(U, [640, 1280]).split(", ")).toHaveLength(2);
  });
  it("leaves other hosts alone", () => {
    expect(unsplashUrl("https://example.com/a.jpg", 640)).toBe("https://example.com/a.jpg");
  });
});
