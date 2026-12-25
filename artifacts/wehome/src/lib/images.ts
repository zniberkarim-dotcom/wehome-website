/**
 * Image sizes for the listing photos and the stock pictures.
 *
 * Listing photos live in Supabase Storage, uploaded at full size (some PNGs weigh more than 1 MB). Storage can resize and re-encode
 * on the fly (`/storage/v1/render/image/public/...`): the same photo at 540 px wide is about 24 KB as WebP, against 200 KB to 1.3 MB.
 * Any address that is not a Storage public object (a local file, another host) is returned unchanged.
 */

const STORAGE_PUBLIC = /^(https:\/\/[a-z0-9-]+\.supabase\.co)\/storage\/v1\/object\/public\/(.+)$/;

export type PhotoPreset = "card" | "gallery" | "full";

const PRESETS: Record<PhotoPreset, { widths: number[]; sizes: string }> = {
  /** A listing card: one column on a phone, two on a tablet, three on a desktop. */
  card: { widths: [360, 540, 720], sizes: "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" },
  /** The photo on top of a listing page. */
  gallery: { widths: [480, 768, 1080], sizes: "(min-width: 1024px) 66vw, 100vw" },
  /** The full-screen viewer. */
  full: { widths: [768, 1280, 1920], sizes: "100vw" },
};

export function isStoragePhoto(url: string): boolean {
  return STORAGE_PUBLIC.test(url);
}

/** The Storage address of `url` resized to `width` pixels (WebP when the browser accepts it). */
export function resizedPhotoUrl(url: string, width: number, quality = 70): string {
  const m = STORAGE_PUBLIC.exec(url);
  if (!m) return url;
  return `${m[1]}/storage/v1/render/image/public/${m[2]}?width=${width}&quality=${quality}`;
}

/** `src`, `srcSet` and `sizes` for an `<img>`. A photo outside Storage gets its plain `src` only. */
export function photoProps(url: string, preset: PhotoPreset): { src: string; srcSet?: string; sizes?: string } {
  if (!isStoragePhoto(url)) return { src: url };
  const { widths, sizes } = PRESETS[preset];
  return {
    src: resizedPhotoUrl(url, widths[1]),
    srcSet: widths.map((w) => `${resizedPhotoUrl(url, w)} ${w}w`).join(", "),
    sizes,
  };
}

/** A stock picture from Unsplash at `width` px, in the format the browser prefers. */
export function unsplashUrl(url: string, width: number, quality = 70): string {
  if (!url.startsWith("https://images.unsplash.com/")) return url;
  const u = new URL(url);
  u.searchParams.set("w", String(width));
  u.searchParams.set("q", String(quality));
  u.searchParams.set("auto", "format");
  u.searchParams.set("fit", "crop");
  return u.toString();
}

/** `srcSet` for a stock picture. */
export function unsplashSrcSet(url: string, widths: number[], quality = 70): string {
  return widths.map((w) => `${unsplashUrl(url, w, quality)} ${w}w`).join(", ");
}
