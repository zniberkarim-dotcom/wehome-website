export interface NavLink {
  name: string;
  href: string;
  external?: boolean;
}

/**
 * The menu page: four big words (Acheter, Louer, Vendre, Estimer), then small links.
 * "Terrains" is there only when at least one plot is online: an empty page in the menu is a dead end. The page itself stays reachable by its address
 * (a shared link, a bookmark, a search result). Espace pro leaves the site for the CRM, so it is a plain external link.
 */
export function buildMenuLinks(
  t: (key: string) => string,
  opts: { hasLand: boolean; proUrl?: string }
): { main: NavLink[]; small: NavLink[] } {
  return {
    main: [
      { name: t("nav.buy"), href: "/acheter" },
      { name: t("nav.rent"), href: "/louer" },
      { name: t("nav.sell"), href: "/publier" },
      { name: t("nav.estimate"), href: "/estimer" },
    ],
    small: [
      { name: t("nav.my_favorites"), href: "/favoris" },
      { name: t("nav.finance_short"), href: "/financement" },
      { name: t("nav.offices"), href: "/bureaux" },
      ...(opts.hasLand ? [{ name: t("nav.terrains"), href: "/terrains" }] : []),
      { name: t("nav.the_agents"), href: "/agents" },
      { name: t("nav.agent_portal"), href: opts.proUrl ?? "/espace-agent", external: true },
    ],
  };
}
