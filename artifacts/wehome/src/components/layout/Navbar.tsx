import { useCallback, useState } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { SiteMenu } from "./SiteMenu";

/**
 * The header of every public page: the logo on the left, "Vendre" and "Menu" on the right, nothing else.
 * Everything else is in the menu (SiteMenu), which opens only when the visitor asks.
 *
 * `theme` — declares what the header sits on, per page.
 *  "dark"  — a photo or a dark area sits behind the header: transparent, white logo and words. The page puts a dark shade at the top of its photo.
 *  "light" — the page has a light top: cream bar, the logo in its colours, dark words.
 *
 * Passed explicitly on every route so the choice is visible in each page rather than inherited silently.
 * Enforced by a no-restricted-syntax rule in eslint.config.mjs.
 */
export function Navbar({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const dark = theme === "dark";
  const word = cn(
    "inline-flex min-h-11 items-center px-2 text-[15px] font-medium transition-colors",
    dark ? "text-white hover:text-white/80 [text-shadow:0_1px_6px_rgba(0,0,0,0.45)]" : "text-[#1c1917] hover:text-[#5C1428]"
  );

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 flex h-[72px] items-center justify-between px-5 sm:px-8 lg:px-10",
          dark ? "bg-transparent" : "border-b border-black/5 bg-[#FBF9F5]"
        )}
      >
        <Link href="/" aria-label="WeHome" className="flex min-h-11 items-center">
          <Logo height={32} className={cn(dark && "brightness-0 invert")} />
        </Link>
        <nav aria-label={t("nav.menu")} className="flex items-center gap-2 sm:gap-4">
          <Link href="/publier" className={word}>
            {t("nav.sell")}
          </Link>
          <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={word}>
            {t("nav.menu")}
          </button>
        </nav>
      </header>
      <SiteMenu open={open} onClose={close} />
    </>
  );
}
