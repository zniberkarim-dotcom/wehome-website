/**
 * Work zones for the /network application: pick a city from the places reference, then up to MAX_QUARTIERS_PER_CITY quartiers of
 * that city; add as many cities as needed. Nothing is typed freely, so the CRM only ever receives places it knows.
 */
import { useState } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PlaceSearch } from "@/components/geo/PlaceSearch";
import { EMPTY_PLACE, type PlaceValue } from "@/lib/geo";
import { MAX_QUARTIERS_PER_CITY } from "@/lib/networkConfig";
import { addCity, removeCity, toggleQuartier, type Zone } from "@/lib/networkApplication";

const DARK_INPUT =
  "w-full rounded-xl py-3 pl-10 pr-4 text-base text-white placeholder:text-white/30 outline-none";
const DARK_STYLE = {
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.1)",
} as const;

function QuartierAdder({
  zone,
  onPick,
}: {
  zone: Zone;
  onPick: (slug: string, name: string) => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState<PlaceValue>(EMPTY_PLACE);
  const full = zone.quartiers.length >= MAX_QUARTIERS_PER_CITY;
  if (full)
    return (
      <p className="text-xs text-white/50">
        {t("network.zones_max", { max: MAX_QUARTIERS_PER_CITY })}
      </p>
    );
  return (
    <div style={DARK_STYLE} className="rounded-xl">
      <PlaceSearch
        mode="quartier"
        city={{
          type: "city",
          slug: zone.city.slug,
          name: zone.city.name,
          name_ar: null,
          city: null,
          province: null,
          region: null,
          label: zone.city.name,
          validated: true,
          listings: 0,
          matched_on: null,
          aliases: [],
        }}
        value={value}
        onChange={setValue}
        showCounts={false}
        placeholder={t("network.zones_quartier_placeholder", { city: zone.city.name })}
        inputClassName={DARK_INPUT}
        onCommit={(v) => {
          if (v.place) onPick(v.place.slug, v.place.name);
          setValue(EMPTY_PLACE);
        }}
      />
    </div>
  );
}

export function ZonePicker({
  zones,
  onChange,
}: {
  zones: Zone[];
  onChange: (next: Zone[]) => void;
}) {
  const { t } = useTranslation();
  const [cityValue, setCityValue] = useState<PlaceValue>(EMPTY_PLACE);

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/40">
        {t("network.zones_hint", { max: MAX_QUARTIERS_PER_CITY })}
      </p>
      {zones.map((z) => (
        <div
          key={z.city.slug}
          className="space-y-3 rounded-xl p-4"
          style={{
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-white">{z.city.name}</p>
            <button
              type="button"
              onClick={() => onChange(removeCity(zones, z.city.slug))}
              className="text-xs text-white/50 hover:text-white"
            >
              {t("network.zones_remove_city")}
            </button>
          </div>
          {z.quartiers.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {z.quartiers.map((q) => (
                <span
                  key={q.slug}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white"
                  style={{ background: "hsl(var(--primary))" }}
                >
                  {q.name}
                  <button
                    type="button"
                    aria-label={`${t("network.zones_remove_city")} ${q.name}`}
                    onClick={() => onChange(toggleQuartier(zones, z.city.slug, q))}
                  >
                    <X size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <QuartierAdder
            zone={z}
            onPick={(slug, name) =>
              onChange(
                z.quartiers.some((x) => x.slug === slug)
                  ? zones
                  : toggleQuartier(zones, z.city.slug, { slug, name })
              )
            }
          />
        </div>
      ))}
      <div style={DARK_STYLE} className="rounded-xl">
        <PlaceSearch
          mode="city"
          value={cityValue}
          onChange={setCityValue}
          showCounts={false}
          placeholder={t("network.zones_city_placeholder")}
          inputClassName={DARK_INPUT}
          onCommit={(v) => {
            if (v.place) onChange(addCity(zones, { slug: v.place.slug, name: v.place.name }));
            setCityValue(EMPTY_PLACE);
          }}
        />
      </div>
    </div>
  );
}
