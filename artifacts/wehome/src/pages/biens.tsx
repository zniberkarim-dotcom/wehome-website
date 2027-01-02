import { lazy, Suspense, useEffect, useState } from "react";
import { useSearch, useLocation, useRoute, Link } from "wouter";
import { notifyMeUrl } from "@/lib/contactPrefill";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  User,
  LayoutList,
  Map,
  Bell,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { setPageMeta } from "@/lib/pageMeta";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PropertyCard } from "@/components/home/PropertyCard";
import { OneHome } from "@/components/biens/OneHome";
import { indexFromParam } from "@/lib/homeFacts";
// The map (and the Google Maps loader behind it) is only fetched when the visitor opens the map view.
const PropertyMap = lazy(() =>
  import("@/components/biens/PropertyMap").then((m) => ({ default: m.PropertyMap }))
);
import {
  fetchProperties,
  fetchAgentById,
  parseFilterParams,
  buildSearchUrl,
  PROPERTY_TYPES,
  PAGE_SIZE_EXPORT as PAGE_SIZE,
  type FilterParams,
} from "@/lib/data";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PlaceSearch } from "@/components/geo/PlaceSearch";
import {
  EMPTY_PLACE,
  fetchPlaces,
  placeKey,
  placeUrl,
  resolvePlaceKey,
  type PlaceValue,
} from "@/lib/geo";

const SORT_KEYS = [
  { value: "recent", labelKey: "biens.sort_recent" },
  { value: "prix_asc", labelKey: "biens.sort_price_asc" },
  { value: "prix_desc", labelKey: "biens.sort_price_desc" },
  { value: "surface", labelKey: "biens.sort_surface" },
];

const ROOM_COUNT_OPTIONS = [1, 2, 3, 4, 5] as const;
const SDB_COUNT_OPTIONS = [1, 2, 3, 4] as const;
const SALONS_COUNT_OPTIONS = [1, 2, 3, 4] as const;

/** Backend values (kept as-is in DB) paired with i18n keys for display.
 *  Toggle state continues to use the FR backend value — only the label is translated. */
const ETAT_OPTIONS: { value: string; labelKey: string }[] = [
  { value: "Neuf", labelKey: "biens.condition_new" },
  { value: "Bon état", labelKey: "biens.condition_good" },
  { value: "À rénover", labelKey: "biens.condition_renovate" },
];
const FEATURE_OPTIONS: { value: string; labelKey: string }[] = [
  { value: "Cuisine équipée", labelKey: "biens.feature_kitchen" },
  { value: "Climatisation", labelKey: "biens.feature_ac" },
  { value: "Chauffage", labelKey: "biens.feature_heating" },
  { value: "Ascenseur", labelKey: "biens.feature_elevator" },
  { value: "Concierge", labelKey: "biens.feature_concierge" },
  { value: "Gardien", labelKey: "biens.feature_doorman" },
  { value: "Sécurité 24/7", labelKey: "biens.feature_security" },
  { value: "Balcon", labelKey: "biens.feature_balcony" },
  { value: "Terrasse", labelKey: "biens.feature_terrace" },
  { value: "Jardin", labelKey: "biens.feature_garden" },
  { value: "Piscine", labelKey: "biens.feature_pool" },
  { value: "Parking", labelKey: "biens.feature_parking" },
  { value: "Garage", labelKey: "biens.feature_garage" },
  { value: "Vue mer", labelKey: "biens.feature_sea_view" },
  { value: "Vue dégagée", labelKey: "biens.feature_clear_view" },
];

// ── Filter panel (desktop sidebar + mobile sheet) ─────────────────────────────

/** Toggle a value inside an array filter; returns undefined when the array becomes empty
 *  so the URL stays clean. */
function toggleInArray<T>(arr: T[] | undefined, value: T): T[] | undefined {
  const current = arr ?? [];
  const next = current.includes(value) ? current.filter((x) => x !== value) : [...current, value];
  return next.length ? next : undefined;
}

/** The place of a clean URL key, cached and shared by everything on the page. */
function usePlace(key: string | undefined, transaction?: FilterParams["transaction"]) {
  return useQuery({
    queryKey: ["geo", "place", key ?? "", transaction ?? ""],
    queryFn: () => resolvePlaceKey(key!, transaction),
    enabled: !!key,
    staleTime: 5 * 60_000,
  });
}

/** One search box for a city or a quartier, above the results (visible on mobile too). */
function PlaceBar({
  params,
  onUpdate,
}: {
  params: FilterParams;
  onUpdate: (next: FilterParams) => void;
}) {
  const { t } = useTranslation();
  const { data: current } = usePlace(params.place, params.transaction);
  const [value, setValue] = useState<PlaceValue>(EMPTY_PLACE);
  // Follow the URL: a pick, a filter, the back button.
  useEffect(() => {
    setValue(
      current
        ? { text: current.label, place: current }
        : { text: params.place ? "" : (params.city ?? ""), place: null }
    );
  }, [current, params.place, params.city]);

  const commit = (next: PlaceValue) =>
    onUpdate({
      ...params,
      place: next.place ? placeKey(next.place) : undefined,
      city: next.place ? undefined : next.text.trim() || undefined,
      page: undefined,
    });

  return (
    <PlaceSearch
      value={value}
      onChange={(next) => {
        setValue(next);
        // Emptying the box clears the place filter.
        if (!next.text && (params.place || params.city)) commit(next);
      }}
      onCommit={commit}
      mode="any"
      allowFree
      transaction={params.transaction}
      placeholder={t("biens.place_search", {
        defaultValue: "Ville ou quartier : Casablanca, Maârif, Marrakech…",
      })}
    />
  );
}

/** Filters: the city first, then a quartier of that city. Both come from the places reference. */
function PlaceFilters({
  params,
  set,
}: {
  params: FilterParams;
  set: (partial: Partial<FilterParams>) => void;
}) {
  const { t } = useTranslation();
  const [cityKey, quartierSlug] = (params.place ?? "").split("/");
  const cities = useQuery({
    queryKey: ["geo", "cities", params.transaction ?? ""],
    queryFn: () => fetchPlaces({ kind: "city", transaction: params.transaction, limit: 20 }),
    staleTime: 5 * 60_000,
  });
  const quartiers = useQuery({
    queryKey: ["geo", "quartiers", cityKey, params.transaction ?? ""],
    queryFn: () =>
      fetchPlaces({
        kind: "quartier",
        city: cityKey,
        transaction: params.transaction,
        limit: 20,
      }),
    enabled: !!cityKey,
    staleTime: 5 * 60_000,
  });
  // The chosen place may not be in the lists (no listing for this transaction, or not yet reviewed).
  const chosen = usePlace(params.place, params.transaction);
  const cityOptions = [...(cities.data ?? [])];
  if (cityKey && !cityOptions.some((c) => c.slug === cityKey)) {
    const c = chosen.data?.type === "city" ? chosen.data : chosen.data?.city;
    cityOptions.push({ slug: cityKey, name: c?.name ?? cityKey } as (typeof cityOptions)[number]);
  }
  const quartierOptions = [...(quartiers.data ?? [])];
  if (
    quartierSlug &&
    chosen.data?.type === "quartier" &&
    !quartierOptions.some((q) => q.slug === quartierSlug)
  )
    quartierOptions.push(chosen.data);

  const selectClass =
    "w-full min-h-[44px] px-3 py-2.5 rounded-[6px] bg-background border border-border/50 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 text-base lg:text-sm disabled:opacity-50";
  return (
    <>
      <FilterGroup label={t("biens.city", { defaultValue: "Ville" })}>
        <select
          aria-label={t("biens.city", { defaultValue: "Ville" })}
          value={cityKey ?? ""}
          onChange={(e) => set({ place: e.target.value || undefined, city: undefined })}
          className={selectClass}
        >
          <option value="">{t("biens.all_cities", { defaultValue: "Toutes les villes" })}</option>
          {cityOptions.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
              {c.listings ? ` (${c.listings})` : ""}
            </option>
          ))}
        </select>
        {params.city && !params.place && (
          <button
            type="button"
            onClick={() => set({ city: undefined })}
            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20"
          >
            « {params.city} » <X size={12} aria-hidden />
          </button>
        )}
      </FilterGroup>
      <FilterGroup label={t("biens.quartier", { defaultValue: "Quartier" })}>
        <select
          aria-label={t("biens.quartier", { defaultValue: "Quartier" })}
          value={quartierSlug ?? ""}
          disabled={!cityKey}
          onChange={(e) =>
            set({ place: e.target.value ? `${cityKey}/${e.target.value}` : cityKey })
          }
          className={selectClass}
        >
          <option value="">
            {cityKey
              ? t("biens.all_quartiers", { defaultValue: "Tous les quartiers" })
              : t("biens.pick_city", { defaultValue: "Choisissez d'abord une ville" })}
          </option>
          {quartierOptions.map((q) => (
            <option key={q.slug} value={q.slug}>
              {q.name}
              {q.listings ? ` (${q.listings})` : ""}
            </option>
          ))}
        </select>
      </FilterGroup>
    </>
  );
}

function FilterPanel({
  params,
  onUpdate,
}: {
  params: FilterParams;
  onUpdate: (next: FilterParams) => void;
}) {
  const { t } = useTranslation();
  function set(partial: Partial<FilterParams>) {
    onUpdate({ ...params, ...partial, page: undefined });
  }

  const hasActiveFilters = [
    params.transaction,
    params.types?.length,
    params.city,
    params.place,
    params.prix_min ?? params.prix_max,
    params.surface_min ?? params.surface_max,
    params.chambres?.length,
    params.sdb?.length,
    params.salons?.length,
    params.etat?.length,
    params.is_furnished,
    params.features?.length,
  ].some(Boolean);

  return (
    <div className="space-y-6">
      {/* Transaction */}
      <FilterGroup label={t("biens.transaction")}>
        <div className="flex gap-2">
          {(
            [
              { labelKey: "biens.transaction_all", value: undefined },
              { labelKey: "biens.transaction_buy", value: "Vente" as const },
              { labelKey: "biens.transaction_rent", value: "Location" as const },
            ] as const
          ).map((opt) => (
            <button
              key={opt.labelKey}
              onClick={() => set({ transaction: opt.value })}
              className={`flex-1 py-2 rounded-full text-sm font-medium border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                params.transaction === opt.value
                  ? "bg-primary text-white border-primary"
                  : "bg-background text-muted-foreground border-border hover:bg-sand/50"
              }`}
            >
              {t(opt.labelKey)}
            </button>
          ))}
        </div>
      </FilterGroup>

      {/* Ville / Quartier */}
      <PlaceFilters params={params} set={set} />

      {/* Type de bien — multi-select */}
      <FilterGroup
        label={t("biens.property_type")}
        hint={
          params.types?.length
            ? t("biens.selected", { count: params.types.length })
            : t("biens.multiple_choices")
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {PROPERTY_TYPES.map((type) => {
            const active = params.types?.includes(type) ?? false;
            return (
              <button
                key={type}
                onClick={() => set({ types: toggleInArray(params.types, type) })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-sand/50"
                }`}
              >
                {t(`types.${type}`, { defaultValue: type })}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* Budget — typed min/max */}
      <FilterGroup label={t("biens.budget_mad")}>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={t("biens.min")}
            value={params.prix_min ?? ""}
            onChange={(e) => set({ prix_min: e.target.value ? Number(e.target.value) : undefined })}
            className="w-full px-3 py-2.5 rounded-[6px] bg-background border border-border/50 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 text-sm tabular-nums transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
          <input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={t("biens.max")}
            value={params.prix_max ?? ""}
            onChange={(e) => set({ prix_max: e.target.value ? Number(e.target.value) : undefined })}
            className="w-full px-3 py-2.5 rounded-[6px] bg-background border border-border/50 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 text-sm tabular-nums transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
        </div>
      </FilterGroup>

      {/* Surface min / max — typed */}
      <FilterGroup label={t("biens.surface_m2")}>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={t("biens.min")}
            value={params.surface_min ?? ""}
            onChange={(e) =>
              set({ surface_min: e.target.value ? Number(e.target.value) : undefined })
            }
            className="w-full px-3 py-2.5 rounded-[6px] bg-background border border-border/50 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 text-sm tabular-nums transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
          <input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder={t("biens.max")}
            value={params.surface_max ?? ""}
            onChange={(e) =>
              set({ surface_max: e.target.value ? Number(e.target.value) : undefined })
            }
            className="w-full px-3 py-2.5 rounded-[6px] bg-background border border-border/50 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 text-sm tabular-nums transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          />
        </div>
      </FilterGroup>

      {/* Chambres — multi-select */}
      <FilterGroup label={t("biens.bedrooms")} hint={t("biens.multiple_choices")}>
        <div className="grid grid-cols-5 gap-1.5">
          {ROOM_COUNT_OPTIONS.map((n) => {
            const active = params.chambres?.includes(n) ?? false;
            return (
              <button
                key={n}
                onClick={() => set({ chambres: toggleInArray(params.chambres, n) })}
                className={`py-2 rounded-full text-xs font-bold border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-background text-foreground/80 border-border hover:bg-sand/50"
                }`}
              >
                {n === 5 ? "5+" : n}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* Salles de bains — multi-select */}
      <FilterGroup label={t("biens.bathrooms")} hint={t("biens.multiple_choices")}>
        <div className="grid grid-cols-4 gap-1.5">
          {SDB_COUNT_OPTIONS.map((n) => {
            const active = params.sdb?.includes(n) ?? false;
            return (
              <button
                key={n}
                onClick={() => set({ sdb: toggleInArray(params.sdb, n) })}
                className={`py-2 rounded-full text-xs font-bold border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-background text-foreground/80 border-border hover:bg-sand/50"
                }`}
              >
                {n === 4 ? "4+" : n}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* Salons — multi-select */}
      <FilterGroup label={t("biens.salons", "Salons")} hint={t("biens.multiple_choices")}>
        <div className="grid grid-cols-4 gap-1.5">
          {SALONS_COUNT_OPTIONS.map((n) => {
            const active = params.salons?.includes(n) ?? false;
            return (
              <button
                key={`salon-${n}`}
                onClick={() => set({ salons: toggleInArray(params.salons, n) })}
                className={`py-2 rounded-full text-xs font-bold border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-background text-foreground/80 border-border hover:bg-sand/50"
                }`}
              >
                {n === 4 ? "4+" : n}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* État du bien — multi-select */}
      <FilterGroup label={t("biens.condition")}>
        <div className="flex flex-wrap gap-1.5">
          {ETAT_OPTIONS.map((s) => {
            const active = params.etat?.includes(s.value) ?? false;
            return (
              <button
                key={s.value}
                onClick={() => set({ etat: toggleInArray(params.etat, s.value) })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-sand/50"
                }`}
              >
                {t(s.labelKey)}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* Équipements — multi-select */}
      <FilterGroup
        label={t("biens.features")}
        hint={
          params.features?.length
            ? t("biens.selected", { count: params.features.length })
            : t("biens.multiple_choices")
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {FEATURE_OPTIONS.map((f) => {
            const active = params.features?.includes(f.value) ?? false;
            return (
              <button
                key={f.value}
                onClick={() => set({ features: toggleInArray(params.features, f.value) })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-sand/50"
                }`}
              >
                {t(f.labelKey)}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      {/* Meublé */}
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium cursor-pointer">{t("biens.furnished_only")}</Label>
        <Switch
          checked={!!params.is_furnished}
          onCheckedChange={(checked) => set({ is_furnished: checked || undefined })}
        />
      </div>

      {/* Reset */}
      {hasActiveFilters && (
        <button
          onClick={() => onUpdate({ sort: params.sort })}
          className="w-full py-2.5 rounded-[6px] border border-border text-sm text-muted-foreground hover:border-primary hover:text-primary transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-center gap-2"
        >
          <X size={14} />
          {t("biens.reset_filters")}
        </button>
      )}
    </div>
  );
}

function FilterGroup({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-[0.05em]">
          {label}
        </p>
        {hint && <span className="text-[10px] text-muted-foreground/70">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

// ── Pagination ────────────────────────────────────────────────────────────────

function Pagination({
  page,
  total,
  pageSize,
  onPage,
}: {
  page: number;
  total: number;
  pageSize: number;
  onPage: (p: number) => void;
}) {
  const { t } = useTranslation();
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;

  const pages: (number | "…")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("…");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("…");
    pages.push(totalPages);
  }

  return (
    <div className="flex items-center justify-center gap-2 mt-12">
      <button
        disabled={page === 1}
        onClick={() => onPage(page - 1)}
        aria-label={t("a11y.prev_page")}
        className="w-9 h-9 rounded-[6px] border border-border flex items-center justify-center text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        <ChevronLeft size={16} />
      </button>
      {pages.map((p, i) =>
        p === "…" ? (
          <span
            key={`e${i}`}
            className="w-9 h-9 flex items-center justify-center text-muted-foreground"
          >
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onPage(p as number)}
            aria-label={t("a11y.page_n", { n: p })}
            aria-current={p === page ? "page" : undefined}
            className={`w-9 h-9 rounded-[6px] text-sm font-medium transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              p === page
                ? "bg-primary text-white"
                : "border border-border text-foreground hover:border-primary hover:text-primary"
            }`}
          >
            {p}
          </button>
        )
      )}
      <button
        disabled={page === totalPages}
        onClick={() => onPage(page + 1)}
        aria-label={t("a11y.next_page")}
        className="w-9 h-9 rounded-[6px] border border-border flex items-center justify-center text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function BiensPage() {
  const { t } = useTranslation();
  const search = useSearch();
  const [, navigate] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  // Clean URLs: /acheter/casablanca/maarif and /louer/rabat (SEO pages later, same component).
  const [onBuy, buyParams] = useRoute("/acheter/:ville?/:quartier?");
  const [onRent, rentParams] = useRoute("/louer/:ville?/:quartier?");
  const routeParams = onBuy ? buyParams : onRent ? rentParams : null;
  const routeKey = routeParams?.ville
    ? [routeParams.ville, routeParams.quartier].filter(Boolean).join("/").toLowerCase()
    : undefined;
  const parsed = parseFilterParams(search);
  const params: FilterParams = {
    ...parsed,
    transaction: onBuy ? "Vente" : onRent ? "Location" : parsed.transaction,
    place: routeKey ?? parsed.place,
  };
  const page = params.page ?? 1;
  const { data: placeNow } = usePlace(params.place, params.transaction);
  // A short address (/acheter/casablanca/anfa) is replaced by the real one (/acheter/casablanca/anfa-anfa-superieur) before searching.
  const canonicalKey = placeNow ? placeKey(placeNow) : undefined;
  const redirecting = !!routeKey && !!canonicalKey && canonicalKey !== routeKey;
  useEffect(() => {
    if (redirecting && canonicalKey) {
      navigate(`${placeUrl(canonicalKey, params.transaction)}${search ? `?${search}` : ""}`, { replace: true });
    }
  }, [redirecting, canonicalKey]);
  const headingKind = params.transaction === "Location" ? "rent" : params.transaction === "Vente" ? "sale" : "all";
  const headingPlace = placeNow?.label ?? params.city;

  // One home at a time (?vue=un): every result is fetched, and moving between them (?n=) must not fetch again.
  const single = params.vue === "un" && viewMode === "list";
  const searchKey = (() => {
    const q = new URLSearchParams(search);
    q.delete("n");
    return q.toString();
  })();
  const {
    data: result,
    isLoading: resultsLoading,
    isError,
  } = useQuery({
    queryKey: ["properties", searchKey, params.transaction, params.place],
    queryFn: () => fetchProperties(params, { all: single }),
    enabled: !redirecting,
  });

  // Fetch agent name when filtering by agent_id
  const { data: filteredAgent } = useQuery({
    queryKey: ["agent-filter", params.agent_id],
    queryFn: () => fetchAgentById(params.agent_id!),
    enabled: !!params.agent_id,
  });

  const isLoading = resultsLoading || redirecting;
  const properties = result?.data ?? [];
  const total = result?.total ?? 0;
  // The page heading, also the tab title and share text: "12 biens à louer à Casablanca" (the server writes the same words before any script runs).
  const heading = t(`biens.h1_${headingKind}${headingPlace ? "_in" : ""}`, { count: total, place: headingPlace });
  useEffect(() => {
    if (isLoading) return;
    return setPageMeta({ title: `${heading} | WeHome`, description: t("biens.meta_desc", { h1: heading }) });
  }, [isLoading, heading, t]);

  function updateParams(next: FilterParams) {
    navigate(buildSearchUrl(next));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const listHref = buildSearchUrl({ ...params, vue: undefined, n: undefined });
  const oneIndex = indexFromParam(params.n, properties.length);

  const activeFilterCount = [
    params.transaction,
    params.types?.length,
    params.city,
    params.place,
    params.prix_min ?? params.prix_max,
    params.surface_min ?? params.surface_max,
    params.chambres?.length,
    params.sdb?.length,
    params.etat?.length,
    params.is_furnished,
    params.features?.length,
    params.agent_id,
  ].filter(Boolean).length;

  // The results one home at a time: no filters, no list, no footer. The list is one link away ("Voir la liste").
  if (single) {
    return (
      <div className="flex min-h-screen flex-col bg-[#FBF9F5]">
        <Navbar theme="light" />
        <main className="flex-grow">
          <h1 className="sr-only">{heading}</h1>
          {isLoading ? (
            <p className="px-5 pt-32 text-[15px] text-[#57534e] sm:px-8 md:px-12">{t("one.loading")}</p>
          ) : isError ? (
            <p className="px-5 pt-32 text-[15px] text-[#57534e] sm:px-8 md:px-12">{t("one.error")}</p>
          ) : properties.length === 0 ? (
            <div className="mx-auto max-w-[720px] px-5 pb-16 pt-32 sm:px-8 md:pt-48">
              <p className="font-display text-[36px] font-semibold leading-[1.1] text-[#1c1917] md:text-[60px]">{t("one.nothing")}</p>
              <p className="mt-4 text-[15px] leading-relaxed text-[#44403c]">{t("one.nothing_help")}</p>
              <Link
                href={notifyMeUrl(params.transaction, params.place ?? params.places?.[0])}
                className="mt-8 inline-flex h-14 items-center gap-2 rounded-[6px] bg-[#5C1428] px-8 text-[16px] font-semibold text-white transition-colors hover:bg-[#4a1020]"
              >
                <Bell size={18} aria-hidden />
                {t("biens.notify_me")}
              </Link>
            </div>
          ) : (
            <OneHome
              homes={properties}
              index={oneIndex}
              onIndex={(i) => navigate(buildSearchUrl({ ...params, n: i + 1 }), { replace: true })}
              listHref={listHref}
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar theme="light" />

      <main className="flex-grow pt-20">
        {/* Sticky results header */}
        <div className="bg-sand/50 border-b border-border sticky top-[64px] z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3 sm:gap-4">
            {/* min-w-0: the count and the place wrap instead of pushing the sort selector off a narrow screen */}
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile filter trigger */}
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <button className="lg:hidden shrink-0 flex items-center gap-2 px-3 py-2 rounded-[6px] border border-border text-sm font-medium hover:border-primary transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                    <SlidersHorizontal size={16} />
                    {t("biens.filters_button")}
                    {activeFilterCount > 0 && (
                      <span className="w-5 h-5 rounded-full bg-primary text-white text-xs flex items-center justify-center">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                </SheetTrigger>
                {/* The title and the close button stay in place; only the filters scroll (the close button used to scroll away with them). */}
                <SheetContent side="left" data-modal="filters" className="w-80 flex flex-col gap-0 overflow-hidden p-0">
                  <p className="shrink-0 border-b border-border/40 px-6 py-4 pr-12 font-display font-bold text-lg">
                    {t("biens.filters_title")}
                  </p>
                  <div data-modal-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                    <FilterPanel
                      params={params}
                      onUpdate={(next) => {
                        updateParams(next);
                        setMobileOpen(false);
                      }}
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <div className="flex items-center gap-2 flex-wrap min-w-0">
                {/* The real heading is the h1 below the bar; this copy keeps the count in view while scrolling (desktop). */}
                <p aria-hidden="true" className="hidden sm:block text-sm font-semibold text-foreground min-w-0">
                  {isLoading ? (
                    <span className="text-muted-foreground">{t("biens.searching")}</span>
                  ) : (
                    heading
                  )}
                </p>
                {/* Agent filter badge */}
                {params.agent_id && filteredAgent && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
                    <User size={12} />
                    {filteredAgent.prenom} {filteredAgent.nom}
                    <button
                      onClick={() =>
                        updateParams({ ...params, agent_id: undefined, page: undefined })
                      }
                      className="ml-0.5 hover:text-destructive transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* View toggle: also on phones (the map used to be desktop only) */}
              <div role="group" aria-label={t("biens.view_label")} className="flex items-center border border-border rounded-full overflow-hidden h-9">
                <button
                  onClick={() => setViewMode("list")}
                  title={t("biens.list_view")}
                  aria-label={t("biens.list_view")}
                  aria-pressed={viewMode === "list"}
                  className={`w-9 h-9 flex items-center justify-center transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    viewMode === "list"
                      ? "bg-primary text-white"
                      : "text-muted-foreground hover:bg-sand/50"
                  }`}
                >
                  <LayoutList size={16} />
                </button>
                <button
                  onClick={() => setViewMode("map")}
                  title={t("biens.map_view")}
                  aria-label={t("biens.map_view")}
                  aria-pressed={viewMode === "map"}
                  className={`w-9 h-9 flex items-center justify-center transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] border-l border-border ${
                    viewMode === "map"
                      ? "bg-primary text-white"
                      : "text-muted-foreground hover:bg-sand/50"
                  }`}
                >
                  <Map size={16} />
                </button>
              </div>

              {/* Sort — hidden in map view on small screens */}
              {viewMode === "list" && (
                <Select
                  value={params.sort ?? "recent"}
                  onValueChange={(v) =>
                    updateParams({ ...params, sort: v as FilterParams["sort"], page: undefined })
                  }
                >
                  <SelectTrigger className="w-[128px] sm:w-[160px] h-9 text-sm rounded-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SORT_KEYS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {t(o.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground mb-4">
            {isLoading ? <span className="text-muted-foreground">{t("biens.searching")}</span> : heading}
          </h1>
          <PlaceBar params={params} onUpdate={updateParams} />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex gap-8">
            {/* Desktop sidebar */}
            <aside className="hidden lg:block w-64 shrink-0">
              <div className="sticky top-24 bg-card border border-border rounded-2xl shadow-sm flex flex-col max-h-[calc(100vh-7rem)]">
                <p className="font-display font-bold text-base px-5 pt-5 pb-3 border-b border-border/40 shrink-0">
                  {t("biens.filters_title")}
                </p>
                <div className="overflow-y-auto px-5 py-4 flex-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-border/60 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
                  <FilterPanel params={params} onUpdate={updateParams} />
                </div>
              </div>
            </aside>

            {/* Results: list or map */}
            <div className="flex-1 min-w-0">
              {viewMode === "map" ? (
                /* ── Map view ── */
                <motion.div
                  key="map-view"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  {isLoading ? (
                    <div className="h-[calc(100svh-200px)] min-h-[420px] sm:min-h-[500px] bg-sand/30 rounded-2xl border border-border animate-pulse" />
                  ) : (
                    <Suspense
                      fallback={
                        <div className="h-[calc(100svh-200px)] min-h-[420px] sm:min-h-[500px] bg-sand/30 rounded-2xl border border-border animate-pulse" />
                      }
                    >
                      <PropertyMap
                        properties={properties}
                        className="h-[calc(100svh-200px)] min-h-[420px] sm:min-h-[500px]"
                      />
                    </Suspense>
                  )}
                  {!isLoading && properties.length === 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="text-center py-16"
                    >
                      <div className="w-16 h-16 rounded-full bg-sand/50 flex items-center justify-center mx-auto mb-4">
                        <Search size={28} className="text-muted-foreground" />
                      </div>
                      <h2 className="text-xl font-display font-bold text-foreground mb-2">
                        {t("biens.no_results")}
                      </h2>
                      <p className="text-muted-foreground">{t("biens.broaden_search")}</p>
                    </motion.div>
                  )}
                </motion.div>
              ) : (
                /* ── List view ── */
                <>
                  {isLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div
                          key={i}
                          className="bg-card rounded-[8px] overflow-hidden border border-border animate-pulse"
                        >
                          <div className="aspect-[4/3] bg-sand/40" />
                          {/* Mirrors the real card: price, title, location, stat line, CTA */}
                          <div className="p-6">
                            <div className="mb-4 space-y-2">
                              <div className="h-8 bg-sand/40 rounded w-2/5" />
                              <div className="h-4 bg-sand/40 rounded w-3/4" />
                              <div className="h-3.5 bg-sand/40 rounded w-1/2" />
                            </div>
                            <div className="py-4 border-y border-border/60">
                              <div className="h-4 bg-sand/40 rounded w-2/3" />
                            </div>
                            <div className="pt-4 mt-2">
                              <div className="h-11 bg-sand/40 rounded-[6px]" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : isError ? (
                    <div className="text-center py-24">
                      <p className="text-muted-foreground">{t("biens.load_error")}</p>
                    </div>
                  ) : properties.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="text-center py-24"
                    >
                      <div className="w-16 h-16 rounded-full bg-sand/50 flex items-center justify-center mx-auto mb-4">
                        <Search size={28} className="text-muted-foreground" />
                      </div>
                      <h2 className="text-xl font-display font-bold text-foreground mb-2">
                        {activeFilterCount > 0 ? t("biens.no_results") : t("biens.no_properties")}
                      </h2>
                      <p className="text-muted-foreground max-w-sm mx-auto">
                        {activeFilterCount > 0
                          ? t("biens.broaden_search")
                          : t("biens.come_back_soon")}
                      </p>
                      {activeFilterCount > 0 && (
                        <button
                          onClick={() => updateParams({ sort: params.sort })}
                          className="mt-6 px-6 py-2.5 rounded-[6px] border border-border text-sm font-medium hover:border-primary hover:text-primary transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        >
                          {t("biens.reset_filters")}
                        </button>
                      )}
                      <div className="mt-8 mx-auto max-w-sm rounded-2xl border border-border bg-sand/30 p-5">
                        <p className="text-sm text-muted-foreground mb-3">{t("biens.notify_hint")}</p>
                        <Link
                          href={notifyMeUrl(params.transaction, params.place)}
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-[6px] bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
                        >
                          <Bell size={16} />
                          {t("biens.notify_me")}
                        </Link>
                      </div>
                    </motion.div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                        {properties.map((property, i) => (
                          <motion.div
                            key={property.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.3,
                              delay: Math.min(i * 0.05, 0.3),
                              ease: [0.22, 1, 0.36, 1],
                            }}
                          >
                            <PropertyCard property={property} priority={i === 0} />
                          </motion.div>
                        ))}
                      </div>

                      <Pagination
                        page={page}
                        total={total}
                        pageSize={PAGE_SIZE}
                        onPage={(p) => updateParams({ ...params, page: p })}
                      />
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
