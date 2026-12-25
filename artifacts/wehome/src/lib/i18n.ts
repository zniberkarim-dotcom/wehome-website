import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import fr from "../locales/fr.json";

export const SUPPORTED_LANGS = ["fr", "en", "zh"] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];
// A new key: the old one also held languages guessed from the browser.
const STORAGE_KEY = "wehome-lang-choice";

/** Resolve initial language: ?lang= → the visitor's own choice → "fr". */
function detectInitialLang(): Lang {
  if (typeof window === "undefined") return "fr";

  // 1. URL query param has highest priority
  const qp = new URLSearchParams(window.location.search).get("lang");
  if (qp && (SUPPORTED_LANGS as readonly string[]).includes(qp)) return qp as Lang;

  // 2. Saved preference
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved && (SUPPORTED_LANGS as readonly string[]).includes(saved)) return saved as Lang;

  return "fr";
}

const initialLang = detectInitialLang();

// French ships with the page (it is the default and the fallback); English and Chinese are fetched only for visitors who use them.
const BUNDLES: Record<Exclude<Lang, "fr">, () => Promise<{ default: Record<string, unknown> }>> = {
  en: () => import("../locales/en.json"),
  zh: () => import("../locales/zh.json"),
};

async function ensureBundle(lang: Lang): Promise<void> {
  if (lang === "fr" || i18n.hasResourceBundle(lang, "translation")) return;
  const bundle = await BUNDLES[lang]();
  i18n.addResourceBundle(lang, "translation", bundle.default, true, true);
}

void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr } },
  lng: "fr",
  fallbackLng: "fr",
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

/** Apply <html lang> on every language change. Only a choice is saved. */
function applyLangSideEffects(lang: string) {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("lang", lang);
    if (lang === "zh") ensureChineseFont();
  }
}

/** The Chinese font is only fetched for visitors who read Chinese (the rest never pay for it). */
function ensureChineseFont() {
  if (document.getElementById("noto-sans-sc")) return;
  const link = document.createElement("link");
  link.id = "noto-sans-sc";
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@300..900&display=swap";
  document.head.appendChild(link);
}
applyLangSideEffects(initialLang);
i18n.on("languageChanged", applyLangSideEffects);
if (initialLang !== "fr") void ensureBundle(initialLang).then(() => i18n.changeLanguage(initialLang));

/** Programmatically switch language (also updates URL ?lang=…). */
export function setLanguage(lang: Lang) {
  void ensureBundle(lang).then(() => i18n.changeLanguage(lang));
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, lang);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", lang);
    window.history.replaceState({}, "", url.toString());
  }
}

export default i18n;
