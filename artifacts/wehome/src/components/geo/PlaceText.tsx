/**
 * A listing's location with clean names from the places reference: "Maarif" + "casablanca" is shown
 * "Maârif, Casablanca", and (on the listing page) links to /acheter/casablanca/maarif.
 *
 * One request per distinct city, shared through react-query, however many cards are on screen. A
 * place the reference does not know (or has not reviewed yet) is shown as the listing wrote it.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  fetchPlaceByKey,
  fetchPlaces,
  placeMatchesText,
  placeUrl,
  slugifyPlace,
  type Place,
  type Transaction,
} from "@/lib/geo";

const STALE = 10 * 60_000;

/** The reference's names for a listing's city and neighbourhood. Either may be null (unknown). */
export function usePlaceNames(city?: string | null, neighborhood?: string | null) {
  const citySlug = slugifyPlace(city);
  const cityQ = useQuery({
    queryKey: ["geo", "place", citySlug, ""],
    queryFn: () => fetchPlaceByKey(citySlug),
    enabled: !!citySlug,
    staleTime: STALE,
  });
  const cityPlace: Place | null =
    cityQ.data && placeMatchesText(cityQ.data, city) ? cityQ.data : null;
  const quartiersQ = useQuery({
    queryKey: ["geo", "quartiers-of", cityPlace?.slug ?? ""],
    queryFn: () => fetchPlaces({ kind: "quartier", city: cityPlace!.slug, limit: 20 }),
    enabled: !!cityPlace && !!neighborhood?.trim(),
    staleTime: STALE,
  });
  const quartierPlace = quartiersQ.data?.find((q) => placeMatchesText(q, neighborhood)) ?? null;
  return { cityPlace, quartierPlace };
}

/** Display text only: safe inside a link. */
export function PlaceText({
  city,
  neighborhood,
  fallback,
}: {
  city?: string | null;
  neighborhood?: string | null;
  fallback: string;
}) {
  const { cityPlace, quartierPlace } = usePlaceNames(city, neighborhood);
  const parts = [quartierPlace?.name ?? neighborhood?.trim(), cityPlace?.name ?? city?.trim()];
  return <>{parts.filter(Boolean).join(", ") || fallback}</>;
}

/** Clean names that link to the city and quartier pages (the listing page). */
export function PlaceLinks({
  city,
  neighborhood,
  transaction,
  fallback,
}: {
  city?: string | null;
  neighborhood?: string | null;
  transaction: Transaction;
  fallback: string;
}) {
  const { cityPlace, quartierPlace } = usePlaceNames(city, neighborhood);
  const link = "hover:text-primary hover:underline underline-offset-4";
  const quartierName = quartierPlace?.name ?? neighborhood?.trim();
  const cityName = cityPlace?.name ?? city?.trim();
  if (!quartierName && !cityName) return <>{fallback}</>;
  return (
    <>
      {quartierName &&
        (quartierPlace && cityPlace ? (
          <Link
            href={placeUrl(`${cityPlace.slug}/${quartierPlace.slug}`, transaction)}
            className={link}
          >
            {quartierName}
          </Link>
        ) : (
          quartierName
        ))}
      {quartierName && cityName && ", "}
      {cityName &&
        (cityPlace ? (
          <Link href={placeUrl(cityPlace.slug, transaction)} className={link}>
            {cityName}
          </Link>
        ) : (
          cityName
        ))}
    </>
  );
}
