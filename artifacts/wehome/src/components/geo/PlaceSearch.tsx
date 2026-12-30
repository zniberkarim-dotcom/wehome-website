/**
 * One autocomplete for a city or a quartier, on the Morocco places reference.
 *
 *   mode "any"      the search bars: cities and quartiers in one list, shown "Quartier, Ville"
 *   mode "city"     a form's city field
 *   mode "quartier" a form's quartier field, inside `city` (a city Place, or null)
 *
 * Accent and spelling tolerant (Fès/Fez, Casa, marakech, Arabic) because the CRM does the matching.
 * Places with listings come first, with their counts. With `allowFree` the visitor may keep text
 * the reference does not know; the form then flags it for review (see `flagFreePlaces`).
 *
 * Mobile first: 16px text (no iOS zoom), 48px rows, a list that scrolls inside the viewport.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Building2, Loader2, MapPin, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EMPTY_PLACE, fetchPlaces, type Place, type PlaceValue, type Transaction } from "@/lib/geo";

export interface PlaceSearchProps {
  value: PlaceValue;
  onChange: (next: PlaceValue) => void;
  mode?: "any" | "city" | "quartier";
  /** For mode "quartier": the chosen city. */
  city?: Place | null;
  transaction?: Transaction;
  placeholder?: string;
  /** Keep text that matches nothing (forms). Search bars leave this off. */
  allowFree?: boolean;
  /** Show the listing counts (search bars). */
  showCounts?: boolean;
  id?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Called when a place is picked or Enter is pressed on free text. */
  onCommit?: (next: PlaceValue) => void;
  "aria-invalid"?: boolean;
}

const DEBOUNCE_MS = 160;

export function PlaceSearch({
  value,
  onChange,
  mode = "any",
  city = null,
  transaction,
  placeholder,
  allowFree = false,
  showCounts = true,
  id,
  className = "",
  inputClassName = "",
  disabled,
  autoFocus,
  onCommit,
  ...rest
}: PlaceSearchProps) {
  const { t } = useTranslation();
  const uid = useId();
  const listId = `${uid}-list`;
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(-1);
  // The text we last searched for: picking a place rewrites the input, which must not re-open the list.
  const searched = useRef<string | null>(null);

  const quartierBlocked = mode === "quartier" && !city;

  const query = useMemo(
    () => ({
      q: value.text,
      city: mode === "quartier" ? city?.slug : undefined,
      transaction,
      limit: mode === "any" ? 8 : 6,
    }),
    [value.text, mode, city?.slug, transaction]
  );

  // Search as the visitor types. Latest request wins.
  useEffect(() => {
    if (!open || quartierBlocked) return;
    if (searched.current === value.text && results.length) return;
    let live = true;
    setLoading(true);
    const timer = setTimeout(
      () => {
        fetchPlaces(query)
          .then((rows) => {
            if (!live) return;
            const filtered = mode === "city" ? rows.filter((r) => r.type === "city") : rows;
            setResults(filtered);
            setFailed(false);
            setActive(-1);
            searched.current = value.text;
          })
          .catch(() => live && (setFailed(true), setResults([])))
          .finally(() => live && setLoading(false));
      },
      value.text ? DEBOUNCE_MS : 0
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // `results` is read only to skip a repeat search; it must not retrigger one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query, mode, quartierBlocked]);

  // A different city makes the earlier quartier results stale.
  useEffect(() => {
    searched.current = null;
    setResults([]);
  }, [city?.slug, transaction]);

  // Close on outside tap.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const pick = useCallback(
    (place: Place) => {
      const text = mode === "any" ? place.label : place.name;
      const next: PlaceValue = { text, place };
      searched.current = text;
      onChange(next);
      onCommit?.(next);
      setOpen(false);
    },
    [mode, onChange, onCommit]
  );

  const commitFree = useCallback(() => {
    const text = value.text.trim();
    if (!text) return;
    const next: PlaceValue = { text, place: null };
    onChange(next);
    onCommit?.(next);
    setOpen(false);
  }, [value.text, onChange, onCommit]);

  const typed = value.text.trim();
  const freeRow = allowFree && typed.length >= 2 && !results.some((r) => r.label === typed);
  const rowCount = results.length + (freeRow ? 1 : 0);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (rowCount ? (a + 1) % rowCount : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (rowCount ? (a <= 0 ? rowCount - 1 : a - 1) : -1));
    } else if (e.key === "Enter") {
      if (open && active >= 0 && active < results.length) {
        e.preventDefault();
        pick(results[active]);
      } else if (open && active === results.length && freeRow) {
        e.preventDefault();
        commitFree();
      } else if (open && results.length && (mode === "any" || !allowFree) && typed) {
        // Search bars: Enter takes the best match rather than submitting half-typed text.
        e.preventDefault();
        pick(results[0]);
      } else if (typed && onCommit) {
        e.preventDefault();
        commitFree();
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const Icon = mode === "any" ? Search : MapPin;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <Icon
        size={18}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${uid}-opt-${active}` : undefined}
        aria-invalid={rest["aria-invalid"]}
        aria-label={
          placeholder ??
          t(mode === "quartier" ? "geo.ph_quartier" : mode === "city" ? "geo.ph_city" : "geo.ph_any")
        }
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint={onCommit ? "search" : "done"}
        inputMode="search"
        disabled={disabled}
        autoFocus={autoFocus}
        value={value.text}
        placeholder={
          placeholder ??
          (mode === "quartier"
            ? t("geo.ph_quartier", { defaultValue: "Quartier" })
            : mode === "city"
              ? t("geo.ph_city", { defaultValue: "Ville" })
              : t("geo.ph_any", { defaultValue: "Ville ou quartier" }))
        }
        onFocus={(e) => {
          setOpen(true);
          // A picked place is replaced by typing, not appended to.
          if (value.place) e.currentTarget.select();
        }}
        onChange={(e) => {
          // Typing makes it free text again until a place is picked.
          onChange({ text: e.target.value, place: null });
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={`w-full min-h-[48px] pl-11 pr-10 py-3 rounded-[6px] border border-border/60 bg-background text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 disabled:opacity-50 disabled:cursor-not-allowed ${inputClassName}`}
      />
      {loading ? (
        <Loader2
          size={16}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground"
          aria-hidden
        />
      ) : value.text ? (
        <button
          type="button"
          aria-label={t("geo.clear", { defaultValue: "Effacer" })}
          onClick={() => {
            onChange(EMPTY_PLACE);
            searched.current = null;
            setOpen(true);
          }}
          className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-muted-foreground hover:text-foreground"
        >
          <X size={16} />
        </button>
      ) : null}

      {open && !quartierBlocked && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1.5 max-h-[min(60vh,22rem)] overflow-y-auto overscroll-contain rounded-[8px] border border-border bg-card shadow-xl py-1"
        >
          {results.map((p, i) => (
            <li
              key={`${p.type}:${p.city?.slug ?? ""}:${p.slug}`}
              id={`${uid}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              // pointerdown, not click: the input must not lose focus first and close the list.
              onPointerDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex items-center gap-3 px-3.5 min-h-[48px] cursor-pointer ${
                i === active ? "bg-sand/70" : "hover:bg-sand/50"
              }`}
            >
              {p.type === "city" ? (
                <Building2 size={16} className="shrink-0 text-primary" aria-hidden />
              ) : (
                <MapPin size={16} className="shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">
                  {mode === "any" || p.type === "city" ? p.label : p.name}
                </span>
                {(() => {
                  // "≈ casa" says which spelling matched; the Arabic name helps a reader of Arabic.
                  const spelling =
                    p.matched_on &&
                    p.matched_on !== p.name.toLowerCase() &&
                    p.matched_on !== p.name_ar
                      ? `≈ ${p.matched_on}`
                      : "";
                  const sub = [spelling, p.name_ar ?? ""].filter(Boolean).join(" · ");
                  return sub ? (
                    <span className="block truncate text-xs text-muted-foreground">{sub}</span>
                  ) : null;
                })()}
              </span>
              {showCounts && p.listings > 0 && (
                <span className="shrink-0 rounded-full bg-primary/10 text-primary text-xs font-semibold px-2 py-0.5">
                  {p.listings}
                </span>
              )}
            </li>
          ))}
          {freeRow && (
            <li
              id={`${uid}-opt-${results.length}`}
              role="option"
              aria-selected={active === results.length}
              onPointerDown={(e) => {
                e.preventDefault();
                commitFree();
              }}
              onMouseEnter={() => setActive(results.length)}
              className={`flex items-center gap-3 px-3.5 min-h-[48px] cursor-pointer border-t border-border/50 ${
                active === results.length ? "bg-sand/70" : "hover:bg-sand/50"
              }`}
            >
              <Search size={16} className="shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                {t("geo.use_typed", { defaultValue: "Utiliser « {{text}} »", text: typed })}
              </span>
            </li>
          )}
          {!loading && !rowCount && (
            <li className="px-3.5 py-3 text-sm text-muted-foreground" role="presentation">
              {failed
                ? t("geo.unavailable", {
                    defaultValue: "Recherche indisponible. Saisissez le lieu à la main.",
                  })
                : t("geo.none", { defaultValue: "Aucun lieu trouvé" })}
            </li>
          )}
        </ul>
      )}
      {open && quartierBlocked && !allowFree && (
        <p className="absolute z-50 left-0 right-0 mt-1.5 rounded-[8px] border border-border bg-card shadow-xl px-3.5 py-3 text-sm text-muted-foreground">
          {t("geo.pick_city_first", { defaultValue: "Choisissez d'abord la ville." })}
        </p>
      )}
    </div>
  );
}
