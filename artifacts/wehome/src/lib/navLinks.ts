export interface NavLink {
  name: string;
  href: string;
  external?: boolean;
}

/**
 * The links of the menu. "Terrains" is there only when at least one plot is online: an empty page in the menu is a dead end.
 * The page itself stays reachable by its address (a shared link, a bookmark, a search result).
 */
export function buildNavLinks(t: (key: string) => string, hasLand: boolean): NavLink[] {
  return [
    { name: t("nav.buy"), href: "/acheter" },
    { name: t("nav.rent"), href: "/louer" },
    ...(hasLand ? [{ name: t("nav.terrains"), href: "/terrains" }] : []),
    { name: t("nav.sell"), href: "/publier" },
    { name: t("nav.estimate"), href: "/estimer" },
    { name: t("nav.financing"), href: "/financement" },
    { name: t("nav.agents"), href: "/agents" },
  ];
}
