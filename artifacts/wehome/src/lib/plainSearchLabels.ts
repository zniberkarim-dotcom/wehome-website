import type { PlainItem } from "./plainSearch";

type T = (key: string, opts?: Record<string, unknown>) => string;

const LOCALE: Record<string, string> = { fr: "fr-FR", en: "en-US", zh: "zh-CN" };

/** 17000000 → "17 M", 1800000 → "1,8 M", 6000 → "6 000", 2000000000 → "2 000 M". */
export function amountLabel(n: number, lang: string): string {
  const locale = LOCALE[lang] ?? "fr-FR";
  if (n >= 1_000_000) return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n / 1_000_000)} M`;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n);
}

/** The words that say what was understood, for one item. Texts live in home.chip.* (fr, en, zh). */
export function itemLabel(item: PlainItem, t: T, lang: string): string {
  switch (item.kind) {
    case "transaction":
      if (item.value === "Vente") return t(item.inferred ? "home.chip.sale_inferred" : "home.chip.sale");
      return t(item.inferred ? "home.chip.rent_inferred" : "home.chip.rent");
    case "type":
      return t(`types.${item.value}`);
    case "place":
      return item.place.label;
    case "choice":
      return item.phrase;
    case "bedrooms":
      if (item.open) return t("home.chip.bedrooms_open", { min: item.min });
      if (item.max !== item.min && item.min === 1) return t("home.chip.bedrooms_upto", { max: item.max });
      if (item.max !== item.min) return t("home.chip.bedrooms_range", { min: item.min, max: item.max });
      return t("home.chip.bedrooms", { count: item.min });
    case "surface":
      return item.min !== undefined
        ? t("home.chip.surface_min", { n: item.min.toLocaleString(LOCALE[lang] ?? "fr-FR") })
        : t("home.chip.surface_max", { n: (item.max ?? 0).toLocaleString(LOCALE[lang] ?? "fr-FR") });
    case "budget":
      if (item.min !== undefined && item.max !== undefined)
        return t("home.chip.budget_range", { min: amountLabel(item.min, lang), max: amountLabel(item.max, lang) });
      if (item.min !== undefined) return t("home.chip.budget_min", { amount: amountLabel(item.min, lang) });
      return t("home.chip.budget_max", { amount: amountLabel(item.max ?? 0, lang) });
    case "furnished":
      return t("home.chip.furnished");
    case "feature":
      return t(`home.chip.feature_${item.value === "Vue mer" ? "sea_view" : item.value.toLowerCase()}`);
  }
}
