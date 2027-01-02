import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { fetchFeaturedProperties, getPropertyImageUrls, type Property } from "@/lib/data";
import { placeCaption } from "@/lib/displayTitle";
import { formatMAD } from "@/lib/utils";
import { ListingImage } from "@/components/biens/ListingImage";
import { useHeroPhoto } from "@/hooks/useHeroPhoto";

/** Three photos, three heights: the page is not a grid of equal cards. */
const HEIGHTS = ["h-[300px] md:h-[520px]", "h-[230px] md:h-[400px]", "h-[170px] md:h-[300px]"];

/**
 * Three homes that are online today. Place and price, nothing else. The home of the opening photo is not shown twice.
 * Nothing online: the section is not drawn.
 */
export function ThreeHomes() {
  const { t } = useTranslation();
  const { property: opening } = useHeroPhoto();
  const { data, isLoading } = useQuery({ queryKey: ["featured-properties"], queryFn: fetchFeaturedProperties, staleTime: 5 * 60_000 });
  const homes = (data ?? []).filter((p) => p.reference !== opening?.reference).slice(0, 3);

  if (!isLoading && homes.length === 0) return null;

  return (
    <section className="bg-[#FBF9F5] px-5 py-16 sm:px-8 md:py-24 lg:px-10">
      <div className="mx-auto max-w-[1280px]">
        <h2 className="max-w-[18ch] font-display text-[30px] font-semibold leading-[1.15] text-[#1c1917] md:text-[44px]">{t("home.three_title")}</h2>
        <ul className="mt-10 grid grid-cols-1 items-end gap-8 md:mt-14 md:grid-cols-3 md:gap-10">
          {isLoading
            ? HEIGHTS.map((h, i) => (
                <li key={i} aria-hidden>
                  <div className={`${h} rounded-[10px] bg-[#EFEAE1]`} />
                  <div className="mt-3 h-[45px]" />
                </li>
              ))
            : homes.map((p, i) => <HomeCard key={p.id} property={p} height={HEIGHTS[i]} />)}
        </ul>
      </div>
    </section>
  );
}

function HomeCard({ property, height }: { property: Property; height: string }) {
  const { t } = useTranslation();
  const photo = getPropertyImageUrls(property)[0];
  const place = [placeCaption(property.neighborhood, property.city), property.city].filter((x, i, a) => x && a.indexOf(x) === i).join(", ");
  const price = property.price > 0 ? `${formatMAD(property.price)}${property.isRental ? t("card.per_month") : ""}` : t("home.price_on_request");
  return (
    <li>
      <Link href={`/bien/${property.id}`} className="group block rounded-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#5C1428]">
        <div className={`${height} overflow-hidden rounded-[10px] bg-[#EFEAE1]`}>
          {photo ? (
            <ListingImage
              url={photo}
              preset="card"
              alt=""
              width={720}
              height={540}
              loading="lazy"
              className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.02]"
            />
          ) : null}
        </div>
        <p className="mt-3 text-[15px] leading-snug text-[#1c1917]">{place}</p>
        <p className="text-[15px] leading-snug text-[#57534e]">{price}</p>
      </Link>
    </li>
  );
}
