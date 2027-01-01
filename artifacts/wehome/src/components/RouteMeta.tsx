import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { setPageMeta } from "@/lib/pageMeta";

/** Address -> key of its title and description (meta.<key>.title / .description in the translation files). The server writes the French ones. */
export const META_KEYS: Record<string, string> = {
  "/": "home",
  "/terrains": "terrains",
  "/estimer": "estimer",
  "/publier": "publier",
  "/vendre": "publier",
  "/financement": "financement",
  "/network": "network",
  "/a-propos": "a_propos",
  "/contact": "contact",
  "/partenaires": "partenaires",
  "/services-pro": "services_pro",
  "/services": "services_pro",
  "/weoffice": "weoffice",
  "/entreprises": "weoffice",
  "/bureaux": "weoffice",
  "/agents": "agents",
  "/mentions-legales": "mentions_legales",
  "/conditions": "conditions",
  "/confidentialite": "confidentialite",
  "/cookies": "cookies",
};

/** Keeps the tab title and share text in step with the page and the language when the visitor moves around without a reload.
 *  Listing pages and the /biens, /acheter, /louer pages set their own. */
export function RouteMeta() {
  const [location] = useLocation();
  const { t, i18n } = useTranslation();
  const key = META_KEYS[location.replace(/\/+$/, "") || "/"];
  useEffect(() => {
    if (!key) return;
    return setPageMeta({ title: t(`meta.${key}.title`), description: t(`meta.${key}.description`) });
  }, [key, t, i18n.language]);
  return null;
}
