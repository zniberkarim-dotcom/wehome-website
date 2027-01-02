import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { Logo } from "./Logo";
import { LanguageLinks } from "./LanguageLinks";
import { PRO_URL } from "@/lib/pro";
import { useFavorites } from "@/hooks/useFavorites";
import { useLandOnline } from "@/hooks/useLandOnline";
import { buildMenuLinks } from "@/lib/navLinks";

/**
 * The menu: a full page, cream, over everything. Four big words, then a few small links.
 * It opens only when the visitor asks (the "Menu" button), closes with Échap, with the button, or when a link is followed,
 * and gives the focus back to the button that opened it. The page behind does not scroll while it is open.
 */
export function SiteMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { count: favorites } = useFavorites();
  const hasLand = useLandOnline();
  const closeRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const { main, small } = buildMenuLinks(t, { hasLand, proUrl: PRO_URL });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      // Tab stays inside the menu.
      if (e.key === "Tab" && rootRef.current) {
        const focusable = rootRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={t("nav.menu")}
      data-modal="site-menu"
      className="fixed inset-0 z-[60] flex flex-col bg-[#FBF9F5] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
    >
      <div className="flex h-[72px] shrink-0 items-center justify-between px-5 sm:px-8 lg:px-10">
        <Link href="/" onClick={onClose} aria-label="WeHome">
          <Logo height={32} />
        </Link>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="flex min-h-11 items-center gap-2 px-1 text-[15px] font-medium text-[#1c1917]"
        >
          <X size={18} aria-hidden />
          {t("nav.close")}
        </button>
      </div>

      <div data-modal-scroll className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-5 pb-8 pt-2 sm:px-8 lg:px-10">
        <nav aria-label={t("nav.menu")} className="flex flex-col gap-1 sm:gap-2">
          {main.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={onClose}
              className="font-display text-[46px] font-semibold leading-[1.08] tracking-tight text-[#1c1917] transition-colors hover:text-[#5C1428] sm:text-[88px] sm:leading-[1.02]"
            >
              {l.name}
            </Link>
          ))}
        </nav>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <ul className="flex flex-wrap gap-x-1 gap-y-0">
            {small.map((l) => (
              <li key={l.href}>
                {l.external ? (
                  <a href={l.href} className="inline-flex min-h-11 items-center px-2 text-[15px] text-[#44403c] hover:text-[#5C1428]">
                    {l.name}
                  </a>
                ) : (
                  <Link href={l.href} onClick={onClose} className="inline-flex min-h-11 items-center px-2 text-[15px] text-[#44403c] hover:text-[#5C1428]">
                    {l.name}
                    {l.href === "/favoris" && favorites > 0 ? <span className="ml-1.5 text-[#78716c]">{favorites}</span> : null}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <LanguageLinks />
        </div>
      </div>
    </div>
  );
}

