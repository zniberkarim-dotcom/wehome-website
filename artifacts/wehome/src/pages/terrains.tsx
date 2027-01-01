import { useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Bell, Search, Upload } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PropertyCard } from "@/components/home/PropertyCard";
import { mapApiProperty, type Property } from "@/lib/data";
import { apiFetchProperties } from "@/lib/wehome-api";
import { LAND_TYPES, LAND_USE_KEYS } from "@/lib/land";
import { filterLand, landCities, landFiltersToQuery, parseLandFilters, type LandFilters } from "@/lib/landSearch";

const FIELD =
  "w-full min-h-[44px] rounded-[6px] border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30";

/** A range of two numbers (min / max), typed freely; the address is updated when the field is left. */
function RangeField({
  label,
  min,
  max,
  onChange,
  idPrefix,
}: {
  label: string;
  min?: number;
  max?: number;
  onChange: (min: number | undefined, max: number | undefined) => void;
  idPrefix: string;
}) {
  const { t } = useTranslation();
  const [lo, setLo] = useState(min === undefined ? "" : String(min));
  const [hi, setHi] = useState(max === undefined ? "" : String(max));
  // The parent gives this field a key made of its two values: a reset or the back button starts it again from the address.
  const read = (v: string) => {
    const n = Number(v.replace(/[\s  ]/g, "").replace(",", "."));
    return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const commit = () => onChange(read(lo), read(hi));
  return (
    <fieldset>
      <legend className="text-xs font-semibold text-muted-foreground mb-1.5">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <input
          id={`${idPrefix}-min`}
          inputMode="decimal"
          aria-label={`${label} — ${t("land.filter.min")}`}
          placeholder={t("land.filter.min")}
          className={FIELD}
          value={lo}
          onChange={(e) => setLo(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
        />
        <input
          id={`${idPrefix}-max`}
          inputMode="decimal"
          aria-label={`${label} — ${t("land.filter.max")}`}
          placeholder={t("land.filter.max")}
          className={FIELD}
          value={hi}
          onChange={(e) => setHi(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
        />
      </div>
    </fieldset>
  );
}

export default function TerrainsPage() {
  const { t } = useTranslation();
  const search = useSearch();
  const [, navigate] = useLocation();
  const filters = useMemo(() => parseLandFilters(search), [search]);

  // The plots are fetched whole (a few dozen) and filtered here: the price is TEXT in the database and cannot be ranged in SQL.
  const { data, isLoading, isError } = useQuery({
    queryKey: ["terrains"],
    queryFn: async (): Promise<Property[]> => {
      const rows = await apiFetchProperties({ types: [...LAND_TYPES], transaction: "Vente" });
      return rows.map((p, i) => mapApiProperty(p, i));
    },
  });
  const all = useMemo(() => data ?? [], [data]);
  const shown = useMemo(() => filterLand(all, filters), [all, filters]);
  const cities = useMemo(() => landCities(all), [all]);
  const active = Object.entries(filters).filter(([k, v]) => k !== "sort" && v !== undefined).length;

  const update = (next: LandFilters) => {
    const q = landFiltersToQuery(next);
    navigate(q ? `/terrains?${q}` : "/terrains");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar theme="light" />
      <main className="flex-grow pt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4">
          <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">{t("land.page.h1")}</h1>
          <p className="mt-3 max-w-3xl text-muted-foreground">{t("land.page.intro")}</p>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <form
            role="search"
            aria-label={t("land.page.filters")}
            onSubmit={(e) => e.preventDefault()}
            className="rounded-2xl border border-border bg-card p-4 sm:p-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground mb-1.5 block">{t("land.filter.city")}</span>
              <select className={FIELD} value={filters.city ?? ""} onChange={(e) => update({ ...filters, city: e.target.value || undefined })}>
                <option value="">{t("land.filter.city_any")}</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground mb-1.5 block">{t("land.filter.use")}</span>
              <select className={FIELD} value={filters.use ?? ""} onChange={(e) => update({ ...filters, use: e.target.value || undefined })}>
                <option value="">{t("land.filter.use_any")}</option>
                {LAND_USE_KEYS.map((u) => (
                  <option key={u} value={u}>
                    {t(`land.use.${u}`)}
                  </option>
                ))}
              </select>
            </label>
            <RangeField
              idPrefix="surface"
              key={`${filters.surfaceMin}-${filters.surfaceMax}`}
              label={t("land.filter.surface")}
              min={filters.surfaceMin}
              max={filters.surfaceMax}
              onChange={(surfaceMin, surfaceMax) => update({ ...filters, surfaceMin, surfaceMax })}
            />
            <RangeField
              idPrefix="prix"
              key={`${filters.priceMin}-${filters.priceMax}`}
              label={t("land.filter.price")}
              min={filters.priceMin}
              max={filters.priceMax}
              onChange={(priceMin, priceMax) => update({ ...filters, priceMin, priceMax })}
            />
            <RangeField
              idPrefix="m2"
              key={`${filters.perM2Min}-${filters.perM2Max}`}
              label={t("land.filter.price_m2")}
              min={filters.perM2Min}
              max={filters.perM2Max}
              onChange={(perM2Min, perM2Max) => update({ ...filters, perM2Min, perM2Max })}
            />
            <label className="flex items-center gap-3 min-h-[44px] self-end text-sm font-medium text-foreground">
              <input
                type="checkbox"
                className="h-5 w-5 accent-primary"
                checked={!!filters.titledOnly}
                onChange={(e) => update({ ...filters, titledOnly: e.target.checked || undefined })}
              />
              {t("land.filter.titled")}
            </label>
            <label className="block sm:col-span-2 lg:col-span-1">
              <span className="text-xs font-semibold text-muted-foreground mb-1.5 block">{t("land.filter.sort")}</span>
              <select className={FIELD} value={filters.sort ?? "recent"} onChange={(e) => update({ ...filters, sort: e.target.value as LandFilters["sort"] })}>
                <option value="recent">{t("land.filter.sort_recent")}</option>
                <option value="prix_asc">{t("land.filter.sort_price_asc")}</option>
                <option value="prix_desc">{t("land.filter.sort_price_desc")}</option>
                <option value="surface">{t("land.filter.sort_surface")}</option>
                <option value="m2_asc">{t("land.filter.sort_m2_asc")}</option>
              </select>
            </label>
            {active > 0 && (
              <button
                type="button"
                onClick={() => update({ sort: filters.sort })}
                className="min-h-[44px] self-end rounded-[6px] border border-border text-sm font-medium hover:border-primary hover:text-primary transition-colors"
              >
                {t("land.page.reset")}
              </button>
            )}
          </form>

          <p className="mt-5 mb-4 text-sm font-medium text-muted-foreground" aria-live="polite">
            {isLoading ? "" : t("land.page.found", { count: shown.length })}
          </p>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-80 rounded-[8px] bg-sand/40 animate-pulse" />
              ))}
            </div>
          ) : isError ? (
            <p className="py-16 text-center text-muted-foreground">{t("land.page.error")}</p>
          ) : shown.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-full bg-sand/50 flex items-center justify-center mx-auto mb-4">
                <Search size={28} className="text-muted-foreground" />
              </div>
              <h2 className="text-xl font-display font-bold text-foreground mb-2">
                {active > 0 ? t("land.page.empty") : t("land.page.none")}
              </h2>
              <p className="text-muted-foreground max-w-sm mx-auto">{t("land.page.empty_hint")}</p>
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/contact?sujet=acheter"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-[6px] bg-primary text-primary-foreground text-sm font-bold hover:bg-primary-hover transition-colors"
                >
                  <Bell size={16} />
                  {t("biens.notify_me")}
                </Link>
                {/* Nothing online at all: the visitor may be the one who has a plot to list. */}
                {all.length === 0 && (
                  <Link
                    href="/publier?type=Terrain"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-[6px] border border-primary text-primary text-sm font-bold hover:bg-primary/5 transition-colors"
                  >
                    <Upload size={16} />
                    {t("land.page.publish")}
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {shown.map((p, i) => (
                <PropertyCard key={p.id} property={p} priority={i === 0} />
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
