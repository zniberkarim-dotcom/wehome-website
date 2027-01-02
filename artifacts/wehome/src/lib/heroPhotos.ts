/**
 * The photos that open the site. Each one is a photo of a home that is ONLINE: it is shown only while that home is online, and the caption says which one.
 *
 * To add a photo: put the home's reference here, make its sizes with `node scripts/make-hero-photo.mjs <source> <slug> <focalY>`
 * (files in public/images/home/), and add it AFTER the others. The first one that is online is shown; none online: a plain cream background.
 * The first one is also what index.html asks the browser for before the app starts: change both together.
 */
export interface HeroPhoto {
  /** The public reference of the home. */
  reference: string;
  /** File name stem in public/images/home/: <slug>-p-<width>.webp (whole photo) and <slug>-l-<width>.webp (wide band). */
  slug: string;
  /** The point of the photo that must stay in view when it is cropped, in percent of its width and height. */
  focal: { x: number; y: number };
}

export const HERO_PHOTOS: readonly HeroPhoto[] = [
  // The living room open on the Hassan II mosque.
  { reference: "WEH-CASA-LOC-APT-0013", slug: "weh-casa-loc-apt-0013", focal: { x: 58, y: 37 } },
];

/** Widths of the files made by scripts/make-hero-photo.mjs. */
export const HERO_WIDTHS = { portrait: [640, 960, 1280, 1792], landscape: [960, 1440, 1792] } as const;

const base = () => `${import.meta.env.BASE_URL}images/home/`;

export function heroSrcSet(photo: HeroPhoto, shape: "portrait" | "landscape"): string {
  const key = shape === "portrait" ? "p" : "l";
  return HERO_WIDTHS[shape].map((w) => `${base()}${photo.slug}-${key}-${w}.webp ${w}w`).join(", ");
}

/** The fallback `src` (the middle size). */
export function heroSrc(photo: HeroPhoto, shape: "portrait" | "landscape"): string {
  return `${base()}${photo.slug}-${shape === "portrait" ? "p-960" : "l-1440"}.webp`;
}

/** Where the cropped photo is anchored: the wide band is cut around the focal height, so only the horizontal point matters there. */
export function heroObjectPosition(photo: HeroPhoto, shape: "portrait" | "landscape"): string {
  return shape === "portrait" ? `${photo.focal.x}% ${photo.focal.y}%` : `${photo.focal.x}% 50%`;
}

/** The first photo whose home is online. `online` is the set of references the API still serves. */
export function firstOnline(photos: readonly HeroPhoto[], online: ReadonlySet<string>): HeroPhoto | null {
  return photos.find((p) => online.has(p.reference)) ?? null;
}
