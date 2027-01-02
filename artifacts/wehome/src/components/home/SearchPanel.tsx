import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowRight, X } from "lucide-react";
import { buildSearchUrl } from "@/lib/data";
import { fetchPlaces, type Place } from "@/lib/geo";
import { criteriaOf, isEmptySearch, parsePlainSearch, removeSpan, resultsAddress, understandWith, type PlainItem, type PlainResult } from "@/lib/plainSearch";
import { itemLabel } from "@/lib/plainSearchLabels";
import { cn } from "@/lib/utils";

/** The places the reference knows that have listings, in one request per kind: what the words of the visitor are compared with first. */
function useBaseDictionary(): Place[] {
  const { data } = useQuery({
    queryKey: ["geo", "plain-search-dictionary"],
    queryFn: async () => {
      const [cities, quartiers] = await Promise.all([fetchPlaces({ kind: "city", limit: 20 }), fetchPlaces({ kind: "quartier", limit: 20 })]);
      return [...cities, ...quartiers];
    },
    staleTime: 5 * 60_000,
  });
  return data ?? [];
}

/** Words the parser could not place are asked of the reference: groups of 2 and 3 words first ("Hay Riad"), then single words, so a place without listings today ("Rabat") is still understood. */
function understand(text: string, base: Place[], dismissed: string[]): Promise<PlainResult> {
  return understandWith(text, base, dismissed, (q) => fetchPlaces({ q, limit: 8 }));
}

/**
 * The one field of the home page. The visitor writes as they speak; what was understood is shown below, each item removable, with the words that were not.
 * Enter or the arrow opens the results, one home at a time. Nothing is sent anywhere: the words are read in the browser.
 */
export function SearchPanel({ photoLine }: { photoLine?: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const [, navigate] = useLocation();
  const base = useBaseDictionary();
  const [text, setText] = useState("");
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [result, setResult] = useState<PlainResult>({ items: [], unknown: [] });
  const [tried, setTried] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const lang = i18n.language?.slice(0, 2) ?? "fr";

  // Read at once with what is known, then again once the reference has answered for the words it did not know.
  useEffect(() => {
    setResult(parsePlainSearch(text, base, { dismissed }));
    if (!text.trim()) return;
    let cancelled = false;
    const id = window.setTimeout(() => {
      void understand(text, base, dismissed).then((r) => {
        if (!cancelled) setResult(r);
      });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [text, base, dismissed]);

  const typed = text.trim().length > 0;

  const onChange = (value: string) => {
    setText(value);
    setTried(false);
    if (!value.trim()) setDismissed([]);
  };

  const remove = (item: PlainItem) => {
    if ("span" in item && item.span) setText((cur) => removeSpan(cur, item.span as [number, number]));
    else setDismissed((d) => [...d, item.id]);
    inputRef.current?.focus();
  };

  /** One tap on a city: the name and the city are written in the field, the sentence then names its city. */
  const pick = (item: Extract<PlainItem, { kind: "choice" }>, place: Place) => {
    const city = place.city?.name ?? place.name;
    setText((cur) => (cur.slice(item.span[0], item.span[1]) === item.phrase ? `${cur.slice(0, item.span[0])}${item.phrase} ${city}${cur.slice(item.span[1])}` : cur));
    inputRef.current?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!typed) {
      inputRef.current?.focus();
      return;
    }
    const final = await understand(text, base, dismissed);
    setResult(final);
    const c = criteriaOf(final);
    if (isEmptySearch(c)) {
      setTried(true);
      return;
    }
    navigate(resultsAddress(c, buildSearchUrl));
  };

  const example = t("home.hint_example");
  const text15 = "text-[15px] leading-snug";

  return (
    <div className="w-full rounded-[10px] bg-[#FBF9F5] p-3 shadow-[0_10px_40px_rgba(0,0,0,0.25)] sm:p-4">
      <form onSubmit={submit} role="search" className="flex items-stretch gap-2 sm:gap-3">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("home.placeholder")}
          aria-label={t("home.placeholder")}
          aria-describedby="home-understood"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="search"
          spellCheck={false}
          maxLength={200}
          className="h-14 min-w-0 flex-1 rounded-[6px] border-0 bg-transparent px-2 font-display text-[22px] leading-none text-[#1c1917] outline-none placeholder:text-[#78716c] focus-visible:ring-2 focus-visible:ring-[#5C1428] sm:h-16 sm:px-3 sm:text-[34px]"
        />
        <button
          type="submit"
          aria-label={t("home.submit")}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[6px] bg-[#5C1428] text-white transition-colors hover:bg-[#4a1020] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5C1428] sm:h-16 sm:w-16"
        >
          <ArrowRight size={26} aria-hidden />
        </button>
      </form>

      <div id="home-understood" aria-live="polite" className={cn("mt-2 px-2 text-[#44403c]", text15)}>
        {typed ? (
          <div className="flex flex-col gap-1.5">
            {result.items.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5" aria-label={t("home.understood")}>
                {result.items.filter((item) => item.kind !== "choice").map((item) => {
                  const label = itemLabel(item, t, lang);
                  return (
                    <li key={item.id} className="inline-flex items-center rounded-full border border-[#d6d3d1] bg-white pl-3 text-[#1c1917]">
                      <span>{label}</span>
                      <button
                        type="button"
                        onClick={() => remove(item)}
                        aria-label={t("home.remove", { item: label })}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#57534e] hover:text-[#5C1428]"
                      >
                        <X size={14} aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {result.items.map((item) =>
              item.kind === "choice" ? (
                <div key={item.id} role="group" aria-label={item.phrase} className="flex flex-wrap items-center gap-1.5">
                  <span>{item.phrase} :</span>
                  {item.options.map((place) => (
                    <button
                      key={place.city?.slug ?? place.slug}
                      type="button"
                      onClick={() => pick(item, place)}
                      aria-label={t("home.choice_pick", { place: item.phrase, city: place.city?.name ?? place.name })}
                      className="inline-flex min-h-11 items-center rounded-full border border-[#5C1428] bg-white px-4 text-[#5C1428] hover:bg-[#5C1428] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5C1428]"
                    >
                      {place.city?.name ?? place.name}
                    </button>
                  ))}
                  <span aria-hidden>{t("home.choice_mark")}</span>
                </div>
              ) : null
            )}
            {result.unknown.length > 0 ? (
              <p>{t("home.not_understood", { words: result.unknown.map((u) => u.text).join(", ") })}</p>
            ) : null}
            {result.items.length === 0 && (tried || result.unknown.length === 0) ? <p>{t("home.nothing_understood")}</p> : null}
          </div>
        ) : (
          <p>
            {t("home.hint_lead")}{" "}
            <button
              type="button"
              onClick={() => {
                onChange(example);
                inputRef.current?.focus();
              }}
              className="text-left text-[#1c1917] underline decoration-[#a8a29e] underline-offset-4 hover:decoration-[#5C1428]"
            >
              {example}
            </button>
          </p>
        )}
      </div>
      {photoLine ? <p className={cn("mt-1 px-2 text-[#44403c]", text15)}>{photoLine}</p> : null}
    </div>
  );
}
