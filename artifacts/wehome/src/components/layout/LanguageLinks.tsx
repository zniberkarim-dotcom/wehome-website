import { useTranslation } from "react-i18next";
import { setLanguage, SUPPORTED_LANGS, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LABEL: Record<Lang, string> = { fr: "FR", en: "EN", zh: "中文" };

/** "FR  EN  中文": the three languages as plain words, the current one underlined. Used in the menu and the footer. */
export function LanguageLinks({ className }: { className?: string }) {
  const { i18n } = useTranslation();
  const current = (SUPPORTED_LANGS as readonly string[]).includes(i18n.language) ? (i18n.language as Lang) : "fr";
  return (
    <div role="group" aria-label="Language" className={cn("flex items-center gap-1", className)}>
      {SUPPORTED_LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          aria-pressed={lang === current}
          onClick={() => setLanguage(lang)}
          className={cn(
            "min-h-11 min-w-11 px-2 text-[15px] underline-offset-[6px] transition-colors",
            lang === current ? "font-semibold text-[#1c1917] underline" : "text-[#57534e] hover:text-[#1c1917]"
          )}
        >
          {LABEL[lang]}
        </button>
      ))}
    </div>
  );
}
