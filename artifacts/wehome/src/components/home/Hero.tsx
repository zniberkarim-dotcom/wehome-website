import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useHeroPhoto } from "@/hooks/useHeroPhoto";
import { HeroBackdrop } from "@/components/layout/HeroBackdrop";
import { placeCaption } from "@/lib/displayTitle";
import { SearchPanel } from "./SearchPanel";

/**
 * The first screen: one photo of one of our homes, one field. 100svh.
 * The photo is the first home of src/lib/heroPhotos.ts that is online (none: a plain cream background). Only the top of the photo is shaded, for the header.
 */
export function Hero() {
  const { t } = useTranslation();
  const { photo, property } = useHeroPhoto();

  const photoLine =
    property && photo ? (
      <>
        {t("home.on_photo")}{" "}
        <Link href={`/bien/${property.id}`} className="text-[#1c1917] underline decoration-[#a8a29e] underline-offset-4 hover:decoration-[#5C1428]">
          {[placeCaption(property.neighborhood, property.city), property.city, t(property.transaction === "Location" ? "home.for_rent" : "home.for_sale")]
            .filter((part, i, all) => part && all.indexOf(part) === i)
            .join(", ")}
        </Link>
      </>
    ) : null;

  return (
    <section className="relative h-[100svh] min-h-[520px] w-full overflow-hidden bg-[#FBF9F5]">
      <HeroBackdrop priority className="absolute inset-0" />
      {/* A dark shade at the top only, for the white logo and words of the header. */}
      {photo ? <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-black/55 via-black/20 to-transparent" /> : null}

      <h1 className="sr-only">{t("home.h1")}</h1>

      <div className="absolute inset-x-0 bottom-3 px-3 sm:bottom-9 sm:px-6">
        <div className="mx-auto w-full max-w-[1080px]">
          <SearchPanel photoLine={photoLine} />
        </div>
      </div>
    </section>
  );
}
