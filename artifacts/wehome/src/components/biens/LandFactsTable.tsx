import { useTranslation } from "react-i18next";
import type { Property } from "@/lib/data";
import { formatMAD } from "@/lib/utils";
import { formatMaxFloors, HECTARE_M2, isLandLegal, isLandUse, pricePerM2 } from "@/lib/land";

const nf = (n: number, digits = 0) => n.toLocaleString("fr-FR", { maximumFractionDigits: digits });

/** The facts of a plot, one row each, in the order a buyer asks for them. A row whose answer is unknown is left out (never "0"). */
export function landFactRows(property: Property, t: (k: string, o?: Record<string, unknown>) => string): { label: string; value: string }[] {
  const land = property.land;
  const rows: { label: string; value: string }[] = [];
  const add = (label: string, value: string | null | undefined) => {
    if (value) rows.push({ label: t(`land.facts.${label}`), value });
  };
  const yesNo = (v: boolean | null | undefined) => (v === null || v === undefined ? "" : v ? t("land.yes") : t("land.no"));

  add("reference", property.reference);
  add("use", land && isLandUse(land.use) ? t(`land.use.${land.use}`) : "");
  add("legal", land && isLandLegal(land.legalStatus) ? t(`land.legal.${land.legalStatus}`) : "");
  if (property.surface > 0) {
    add(
      "surface",
      property.surface >= HECTARE_M2
        ? t("land.facts.area_ha", { value: nf(property.surface), ha: nf(property.surface / HECTARE_M2, 2) })
        : t("land.facts.area", { value: nf(property.surface) })
    );
  }
  add("price", property.price > 0 ? formatMAD(property.price) : t("land.facts.price_on_request"));
  const per = pricePerM2(property.price, property.surface);
  add("price_m2", per ? t("land.per_m2", { value: nf(per) }) : "");
  if (land) {
    add("height", formatMaxFloors(land.maxFloors));
    add("cos", land.cos === null ? "" : nf(land.cos, 2));
    add("ces", land.ces === null ? "" : nf(land.ces, 2));
    add("frontage", land.frontageM === null ? "" : t("land.facts.meters", { value: nf(land.frontageM, 2) }));
    add("facades", land.facades === null ? "" : String(land.facades));
    add("road", land.roadWidthM === null ? "" : t("land.facts.meters", { value: nf(land.roadWidthM, 2) }));
    add("water", yesNo(land.water));
    add("electricity", yesNo(land.electricity));
    add("sewer", yesNo(land.sewer));
    // AVNA only means something for farmland.
    if (land.use === "agricole") add("avna", yesNo(land.avna));
  }
  return rows;
}

export function LandFactsTable({ property }: { property: Property }) {
  const { t } = useTranslation();
  const rows = landFactRows(property, t as never);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="land-facts-title" data-testid="land-facts">
      <h2 id="land-facts-title" className="text-xl font-display font-bold text-foreground mb-4">
        {t("land.facts.title")}
      </h2>
      <table className="w-full border border-border/60 rounded-2xl overflow-hidden text-left">
        <tbody className="divide-y divide-border/60">
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="w-1/2 bg-sand/30 py-3 px-4 text-sm font-medium text-muted-foreground align-top">
                {r.label}
              </th>
              <td className="py-3 px-4 text-sm font-semibold text-foreground">{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">{t("land.facts.from_documents")}</p>
    </section>
  );
}
