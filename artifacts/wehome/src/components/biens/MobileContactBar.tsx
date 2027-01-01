import { Calendar, MessageCircle, Phone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CENTRAL_PHONE } from "@/lib/contact";

/**
 * Contact bar fixed at the bottom of a listing page, phones only (hidden from the `lg` breakpoint, where the contact card is sticky in the sidebar).
 * The three ways to reach WeHome stay in reach of the thumb however far the visitor has scrolled.
 *
 * The bar sits above the iPhone home indicator: `env(safe-area-inset-bottom)` is non-zero only because index.html asks for `viewport-fit=cover`.
 * An in-flow spacer of the same height, dark like the footer, keeps the last lines of the page from hiding behind the bar.
 */
export function MobileContactBar({
  whatsappUrl,
  onVisit,
  onWhatsApp,
  onCall,
  hidden = false,
}: {
  whatsappUrl: string;
  onVisit: () => void;
  /** Optional counters (contact clicks per listing): called when the link is tapped, before the browser follows it. */
  onWhatsApp?: () => void;
  onCall?: () => void;
  /** True while a dialog or the full-screen gallery is open: the bar steps aside, the spacer stays. */
  hidden?: boolean;
}) {
  const { t } = useTranslation();
  const item =
    "flex h-12 items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold leading-none transition-colors";
  return (
    <>
      <div aria-hidden className="h-[calc(4.25rem+env(safe-area-inset-bottom))] bg-foreground lg:hidden" />
      {!hidden && (
        <nav
          aria-label={t("bien.bar_label")}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-[1fr_0.9fr_1.8fr] gap-2">
            <a
              href={whatsappUrl}
              onClick={onWhatsApp}
              target="_blank"
              rel="noopener noreferrer"
              className={`${item} border-2 border-foreground/80 text-foreground`}
            >
              <MessageCircle size={15} aria-hidden />
              {t("bien.bar_whatsapp")}
            </a>
            <a
              href={`tel:${CENTRAL_PHONE}`}
              onClick={onCall}
              className={`${item} border border-border text-foreground`}
            >
              <Phone size={15} aria-hidden />
              {t("bien.bar_call")}
            </a>
            <button
              type="button"
              onClick={onVisit}
              className={`${item} bg-primary text-white`}
            >
              <Calendar size={15} aria-hidden />
              {t("bien.bar_visit")}
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
