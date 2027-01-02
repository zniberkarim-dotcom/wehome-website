import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getPropertyImageUrls, type Property } from "@/lib/data";
import { placeCaption } from "@/lib/displayTitle";
import { factLines, priceText } from "@/lib/homeFacts";
import { photoProps } from "@/lib/images";
import { priceCheckEligible, readReference, referenceUrl } from "@/lib/referencePrice";
import { recordContactClick } from "@/lib/contactClicks";
import { ListingImage } from "./ListingImage";
import { VisitDialog } from "./VisitDialog";
import { useSwipe } from "@/hooks/useSwipe";
import { cn } from "@/lib/utils";

/** Keys that move between homes only when the visitor is not typing and no window is open. */
function arrowsAllowed(e: KeyboardEvent): boolean {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
  const el = e.target as HTMLElement | null;
  if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return false;
  return !document.querySelector('[role="dialog"]');
}

/**
 * One home at a time: a large photo, then the type, the place, the price, two lines of facts and "Visiter"; then Précédent, "1 sur 12", Le suivant.
 * Arrow keys and a swipe on the photo move between homes. The list is one link away. On a phone the photo is on top, the text below, and "Visiter" stays on screen.
 */
export function OneHome({
  homes,
  index,
  onIndex,
  listHref,
}: {
  homes: Property[];
  index: number;
  onIndex: (i: number) => void;
  listHref: string;
}) {
  const { t } = useTranslation();
  const [visitOpen, setVisitOpen] = useState(false);
  const total = homes.length;
  const home = homes[index];
  const hasPrev = index > 0;
  const hasNext = index < total - 1;

  const go = useCallback(
    (i: number) => {
      if (i >= 0 && i < total) onIndex(i);
    },
    [onIndex, total]
  );
  const prev = useCallback(() => go(index - 1), [go, index]);
  const next = useCallback(() => go(index + 1), [go, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!arrowsAllowed(e)) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [next, prev]);

  // The photo of the next home is asked for in advance, so the move is instant.
  useEffect(() => {
    const after = homes[index + 1];
    const url = after ? getPropertyImageUrls(after)[0] : undefined;
    if (url) new Image().src = photoProps(url, "gallery").src;
  }, [homes, index]);

  const { onTouchStart, onTouchEnd } = useSwipe(next, prev);

  if (!home) return null;
  const photo = getPropertyImageUrls(home)[0];
  const place = [placeCaption(home.neighborhood, home.city), home.city].filter((x, i, a) => x && a.indexOf(x) === i).join(", ") || home.location;
  const [facts1, facts2] = factLines(home, t);
  const deal = t(home.isRental ? "home.for_rent" : "home.for_sale");

  const navButton = "inline-flex min-h-11 items-center gap-2 px-1 text-[15px] text-[#1c1917] transition-colors hover:text-[#5C1428] disabled:pointer-events-none disabled:text-[#a8a29e]";

  return (
    <div className="grid min-h-[calc(100svh-72px)] grid-cols-1 pb-24 pt-[72px] md:h-[100svh] md:min-h-0 md:grid-cols-[1.15fr_1fr] md:pb-0">
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="relative h-[42svh] min-h-[240px] overflow-hidden bg-[#EFEAE1] md:h-auto">
        {photo ? (
          <ListingImage
            key={home.id}
            url={photo}
            preset="gallery"
            alt={`${home.title}`}
            width={1080}
            height={810}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
      </div>

      <div className="flex flex-col justify-center gap-6 px-5 py-6 sm:px-8 md:px-12 lg:px-16">
        <div>
          <p className="text-[15px] text-[#57534e]">
            {t(`types.${home.type}`, { defaultValue: home.type })} · {deal}
          </p>
          <h2 className="mt-2 font-display text-[36px] font-semibold leading-[1.05] text-[#1c1917] md:text-[60px]">{place}</h2>
          <p className="mt-3 text-[20px] text-[#1c1917]">{priceText(home, t)}</p>
          <p className="mt-4 text-[15px] leading-relaxed text-[#44403c]">
            {facts1 ? <span className="block">{facts1}</span> : null}
            {facts2 ? <span className="block">{facts2}</span> : null}
          </p>
          <PriceCheck property={home} />
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 bg-[#FBF9F5]/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:bg-transparent md:p-0 md:backdrop-blur-none">
          <button
            type="button"
            onClick={() => setVisitOpen(true)}
            className="flex h-14 w-full items-center justify-center rounded-[6px] bg-[#5C1428] px-8 text-[16px] font-semibold text-white transition-colors hover:bg-[#4a1020] md:w-auto md:min-w-[200px]"
          >
            {t("one.visit")}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" onClick={prev} disabled={!hasPrev} className={navButton}>
            <ArrowLeft size={16} aria-hidden />
            {t("one.previous")}
          </button>
          <span aria-live="polite" className="text-[15px] text-[#57534e]">
            {t("one.count", { n: index + 1, total })}
          </span>
          <button type="button" onClick={next} disabled={!hasNext} className={navButton}>
            {t("one.next")}
            <ArrowRight size={16} aria-hidden />
          </button>
        </div>

        <Link href={listHref} className={cn(navButton, "self-start underline decoration-[#a8a29e] underline-offset-4")}>
          {t("one.see_list")}
        </Link>
      </div>

      <VisitDialog
        property={home}
        open={visitOpen}
        onOpenChange={setVisitOpen}
        onSent={() => {
          if (home.id) void recordContactClick(home.id, "visit");
        }}
      />
    </div>
  );
}

/** "Ce prix est-il juste ?": shown only when the CRM's reference gives a reliable figure; opens on a click, one sentence, no verdict. */
function PriceCheck({ property }: { property: Property }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const eligible = priceCheckEligible(property);
  const { data: fact } = useQuery({
    queryKey: ["reference-price", property.type, property.city, property.neighborhood, property.surface],
    enabled: eligible,
    staleTime: 30 * 60_000,
    retry: false,
    queryFn: async () => {
      const res = await fetch(referenceUrl(property), { headers: { accept: "application/json" } });
      if (!res.ok) return null;
      return readReference(await res.json(), property);
    },
  });
  // A home change hides the answer again.
  useEffect(() => setOpen(false), [property.id]);
  if (!fact) return null;
  const date = new Date(fact.asOf).toLocaleDateString(i18n.language?.slice(0, 2) === "zh" ? "zh-CN" : i18n.language?.slice(0, 2) === "en" ? "en-GB" : "fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const n = (v: number) => v.toLocaleString("fr-FR");
  return (
    <div className="mt-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="min-h-11 text-[15px] text-[#1c1917] underline decoration-[#a8a29e] underline-offset-4 hover:decoration-[#5C1428]">
        {t("one.price_question")}
      </button>
      {open ? (
        <p className="mt-1 text-[15px] leading-relaxed text-[#44403c]">
          {t("one.price_fact", { own: n(fact.ownPerM2), quartier: fact.quartier, median: n(fact.medianPerM2), count: fact.count, date })}
        </p>
      ) : null}
    </div>
  );
}
