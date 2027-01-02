import type { CSSProperties } from "react";
import { useHeroPhoto } from "@/hooks/useHeroPhoto";
import { heroObjectPosition, heroSrc, heroSrcSet } from "@/lib/heroPhotos";
import { cn } from "@/lib/utils";

/**
 * The photo of one of our homes that is online (src/lib/heroPhotos.ts), as a full-bleed background: a tall screen gets the whole photo, a wide one a band of it.
 * Nothing is drawn when no such home is online; the parent keeps its own plain background then. `priority` is for the photo the visitor waits for (the home page).
 */
export function HeroBackdrop({ priority = false, className }: { priority?: boolean; className?: string }) {
  const { photo } = useHeroPhoto();
  if (!photo) return null;
  return (
    <picture>
      <source media="(min-width: 768px)" type="image/webp" srcSet={heroSrcSet(photo, "landscape")} sizes="100vw" />
      <img
        src={heroSrc(photo, "portrait")}
        srcSet={heroSrcSet(photo, "portrait")}
        sizes="100vw"
        alt=""
        width={1792}
        height={2400}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        style={{ "--pos-p": heroObjectPosition(photo, "portrait"), "--pos-l": heroObjectPosition(photo, "landscape") } as CSSProperties}
        className={cn("h-full w-full object-cover [object-position:var(--pos-p)] md:[object-position:var(--pos-l)]", className)}
      />
    </picture>
  );
}
