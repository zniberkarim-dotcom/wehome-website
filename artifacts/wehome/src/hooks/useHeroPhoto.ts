import { useQuery } from "@tanstack/react-query";
import { apiFetchProperty } from "@/lib/wehome-api";
import { mapApiProperty, ACTIVE_PROPERTY_STATUSES, type Property, type PropertyStatus } from "@/lib/data";
import { HERO_PHOTOS, type HeroPhoto } from "@/lib/heroPhotos";

interface Resolved {
  photo: HeroPhoto | null;
  property: Property | null;
}

/** The first photo of the list whose home the API still serves, in the order of the list. None: `photo` is null. */
async function resolve(): Promise<Resolved> {
  for (const photo of HERO_PHOTOS) {
    const dto = await apiFetchProperty(photo.reference);
    if (!dto) continue;
    const property = mapApiProperty(dto, 0);
    if (ACTIVE_PROPERTY_STATUSES.includes((property.status ?? "Disponible") as PropertyStatus)) return { photo, property };
  }
  return { photo: null, property: null };
}

/**
 * The photo that opens a page, and the home it shows.
 * Until the API has answered, the first photo is shown (the browser already has it: index.html asked for it); when the answer is that its home is
 * offline, the next one is taken, and when none is left `photo` is null and the page stays on a plain background. If the API cannot be reached the
 * first photo stays, without a caption.
 */
export function useHeroPhoto(): { photo: HeroPhoto | null; property: Property | null } {
  const { data } = useQuery({ queryKey: ["hero-photo"], queryFn: resolve, staleTime: 10 * 60_000, retry: false });
  if (data) return data;
  return { photo: HERO_PHOTOS[0] ?? null, property: null };
}
