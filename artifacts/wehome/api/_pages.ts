import { SERVICES_PRO_ENABLED } from "../src/lib/features.js";
import { API_URL, clean, escapeHtml, injectListingHead, SITE_URL, slugifyCity, type Listing, type ListingHead } from "./_seo.js";

/**
 * Own title, description, share tags and a heading for each public page, written into the HTML before any script runs
 * (the app is a single-page app: without this every address would answer with the home page's tags).
 * French only: the language choice is made in the browser.
 */
export interface PageDef {
  title: string;
  description: string;
  h1: string;
}

const ALL_PAGES: Record<string, PageDef> = {
  "/biens": {
    title: "Biens immobiliers à vendre et à louer au Maroc | WeHome",
    description: "Tous les biens publiés sur WeHome : appartements, villas, bureaux et terrains à vendre ou à louer, avec photos, prix et contact d'un agent.",
    h1: "Biens immobiliers à vendre et à louer au Maroc",
  },
  "/terrains": {
    title: "Terrains à vendre au Maroc : titrés, en réquisition, melkia | WeHome",
    description: "Terrains à vendre au Maroc : usage, statut juridique, surface, prix total et prix au m². Chaque annonce est vérifiée par l'équipe WeHome.",
    h1: "Terrains à vendre au Maroc",
  },
  "/acheter": {
    title: "Acheter un bien immobilier au Maroc | WeHome",
    description: "Appartements, villas et terrains à vendre au Maroc. Chaque annonce est vérifiée par l'équipe WeHome ; un agent vous répond.",
    h1: "Biens immobiliers à vendre au Maroc",
  },
  "/louer": {
    title: "Louer un bien immobilier au Maroc | WeHome",
    description: "Appartements, villas et bureaux à louer au Maroc. Chaque annonce est vérifiée par l'équipe WeHome ; un agent vous répond.",
    h1: "Biens immobiliers à louer au Maroc",
  },
  "/estimer": {
    title: "Estimer mon bien immobilier | WeHome",
    description: "Une estimation à partir des prix du marché dans votre quartier et de l'avis d'un agent WeHome.",
    h1: "Estimer mon bien",
  },
  "/publier": {
    title: "Publier mon annonce gratuitement | WeHome",
    description: "Décrivez votre bien et ajoutez vos photos : notre équipe vérifie votre annonce, puis la diffuse sur WeHome.",
    h1: "Publiez votre bien gratuitement",
  },
  "/financement": {
    title: "Financer son achat immobilier : simulation de mensualité | WeHome",
    description: "Simulez la mensualité d'un crédit immobilier et estimez votre capacité d'emprunt, puis échangez avec un partenaire bancaire.",
    h1: "Financer votre achat immobilier",
  },
  "/network": {
    title: "Rejoindre le réseau WeHome : agents et agences | WeHome",
    description: "Le réseau WeHome pour les agents immobiliers : rejoignez WeHome et travaillez vos mandats avec ses outils.",
    h1: "Le réseau WeHome pour les agents immobiliers",
  },
  "/a-propos": {
    title: "À propos de WeHome | WeHome",
    description: "WeHome, l'agence immobilière hybride au Maroc : expertise humaine, données de marché et transparence.",
    h1: "À propos de WeHome",
  },
  "/contact": {
    title: "Contacter WeHome | WeHome",
    description: "Une question, un projet d'achat, de location ou de vente ? Écrivez à l'équipe WeHome, nous vous recontactons rapidement.",
    h1: "Contacter WeHome",
  },
  "/partenaires": {
    title: "Agences partenaires : rejoindre WeHome | WeHome",
    description: "WeHome invite les agences à rejoindre une plateforme commune : annonces partagées, standards communs, plus de visibilité.",
    h1: "Agences partenaires",
  },
  "/services-pro": {
    title: "Services Pro pour particuliers : photos, 3D, conciergerie | WeHome",
    description: "Packs pour vendre ou louer son bien : photos retouchées, home staging virtuel, visite 3D et accompagnement par l'équipe WeHome.",
    h1: "Services Pro pour particuliers",
  },
  "/weoffice": {
    title: "WeOffice : bureaux et locaux professionnels au Maroc | WeHome",
    description: "Louer, acheter ou commercialiser des bureaux, plateaux et locaux commerciaux au Maroc avec WeOffice.",
    h1: "WeOffice : l'immobilier d'entreprise",
  },
  "/agents": {
    title: "Réseau d'agents WeHome | WeHome",
    description: "Les agents immobiliers qui travaillent avec WeHome, et comment rejoindre le réseau.",
    h1: "Le réseau d'agents WeHome",
  },
  "/mentions-legales": {
    title: "Mentions légales | WeHome",
    description: "Mentions légales du site wehome.ma.",
    h1: "Mentions légales",
  },
  "/conditions": {
    title: "Conditions d'utilisation | WeHome",
    description: "Conditions d'utilisation du site wehome.ma.",
    h1: "Conditions d'utilisation",
  },
  "/confidentialite": {
    title: "Politique de confidentialité | WeHome",
    description: "Comment WeHome traite vos données personnelles.",
    h1: "Politique de confidentialité",
  },
  "/cookies": {
    title: "Politique relative aux cookies | WeHome",
    description: "Les cookies et traceurs utilisés sur wehome.ma.",
    h1: "Politique relative aux cookies",
  },
};

/** The pages that exist for robots. /services-pro is there only when the Services Pro switch is on (src/lib/features.ts). */
export function pagesFor(servicesPro: boolean): Record<string, PageDef> {
  const pages = { ...ALL_PAGES };
  if (!servicesPro) delete pages["/services-pro"];
  return pages;
}

export const PAGES = pagesFor(SERVICES_PRO_ENABLED);

/** While Services Pro is hidden, its two addresses lead to /publier with a temporary redirect (the page will come back, so never 301). */
export function servicesProRedirect(path: string | null, servicesPro: boolean = SERVICES_PRO_ENABLED): Response | null {
  if (servicesPro || (path !== "/services-pro" && path !== "/services")) return null;
  return new Response(null, { status: 307, headers: { location: "/publier", "cache-control": "public, s-maxage=300" } });
}

export type Kind = "Vente" | "Location";

/** "12 biens à louer à Casablanca" (0 and 1 are singular in French). */
export function cityHeading(count: number, kind: Kind, placeLabel: string): string {
  const n = Math.max(0, Math.floor(count));
  const what = `${n} ${n <= 1 ? "bien" : "biens"} ${kind === "Location" ? "à louer" : "à vendre"}`;
  return placeLabel ? `${what} à ${placeLabel}` : what;
}

export interface PlaceRow {
  slug: string;
  name: string;
  label: string;
  listings: number;
  aliases?: string[];
}

export function placeDescription(count: number, kind: Kind, placeLabel: string): string {
  const what = kind === "Location" ? "à louer" : "à vendre";
  if (count <= 0) {
    return `Aucun bien ${what} à ${placeLabel} pour le moment. Dites-nous ce que vous cherchez : un agent WeHome vous contacte dès qu'un bien correspond.`;
  }
  return `${cityHeading(count, kind, placeLabel)} sur WeHome : photos, prix, surface et contact d'un agent. Chaque annonce est vérifiée par notre équipe.`;
}

export function placeHead(count: number, kind: Kind, place: PlaceRow, key: string): ListingHead & { h1: string } {
  const h1 = cityHeading(count, kind, place.label);
  return {
    title: `${h1} | WeHome`,
    description: placeDescription(count, kind, place.label),
    url: `${SITE_URL}/${kind === "Location" ? "louer" : "acheter"}/${key}`,
    image: `${SITE_URL}/og-image.png`,
    jsonLd: "",
    h1,
  };
}

export function staticHead(path: string, def: PageDef): ListingHead & { h1: string } {
  return { title: def.title, description: def.description, url: `${SITE_URL}${path}`, image: `${SITE_URL}/og-image.png`, jsonLd: "", h1: def.h1 };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** The listings of a place, newest first as the API gives them: a city by its slug, a quartier by its name or one of its spellings. */
export function listingsOfPlace(all: Listing[], key: string, place: PlaceRow, kind: Kind): Listing[] {
  const [citySlug, quartierSlug] = key.split("/");
  const names = new Set([place.name, ...(place.aliases ?? [])].map(norm));
  return all.filter((p) => {
    if (p.transaction !== kind) return false;
    if (slugifyCity(clean(p.city)) !== citySlug) return false;
    return quartierSlug ? names.has(norm(clean(p.neighborhood))) : true;
  });
}

function link(p: Listing): string {
  const where = [clean(p.neighborhood), clean(p.city)].filter(Boolean).join(", ");
  const price = typeof p.price === "number" && p.price > 0 ? ` — ${Math.round(p.price).toLocaleString("fr-FR")} MAD${p.transaction === "Location" ? "/mois" : ""}` : "";
  return `<li><a href="${SITE_URL}/bien/${escapeHtml(String(p.id ?? p.reference))}">${escapeHtml(`${clean(p.type) || "Bien"}${where ? ` — ${where}` : ""}${price}`)}</a></li>`;
}

/** What a visitor without JavaScript (or a reader that does not run it) sees: the heading, one sentence, and up to 12 listings as links. */
export function noscriptBlock(h1: string, description: string, listings: Listing[] = []): string {
  const items = listings.slice(0, 12).map(link).join("");
  return `<noscript><main><h1>${escapeHtml(h1)}</h1><p>${escapeHtml(description)}</p>${items ? `<ul>${items}</ul>` : ""}<p><a href="${SITE_URL}/biens">Tous les biens</a> · <a href="${SITE_URL}/contact">Nous contacter</a></p></main></noscript>`;
}

/** The app's index.html with this page's tags in <head> and its text in a <noscript> block next to the app's root. */
export function renderPage(html: string, head: ListingHead & { h1: string }, listings: Listing[] = []): string {
  const out = injectListingHead(html, head);
  const block = noscriptBlock(head.h1, head.description, listings);
  return /<div id="root"><\/div>/.test(out) ? out.replace('<div id="root"></div>', () => `<div id="root"></div>${block}`) : out.replace("</body>", () => `${block}</body>`);
}

export const PLACES_URL = (key: string, kind: Kind) => `${API_URL}/api/v1/geo/places?slug=${encodeURIComponent(key)}&transaction=${kind}`;

/** The quartier a short address means ("anfa"): an exact spelling, else the only name starting with it, else the only candidate. */
export function pickBestPlace(candidates: (PlaceRow & { matched_on?: string | null })[], query: string): PlaceRow | null {
  const q = norm(query.replace(/-/g, " "));
  if (!q || candidates.length === 0) return null;
  const exact = candidates.filter((p) => (p.matched_on ? norm(p.matched_on) === q : false) || norm(p.name) === q);
  if (exact.length > 0) return [...exact].sort((a, b) => b.listings - a.listings)[0];
  const prefix = candidates.filter((p) => norm(p.name).startsWith(q));
  if (prefix.length === 1) return prefix[0];
  return candidates.length === 1 ? candidates[0] : null;
}
