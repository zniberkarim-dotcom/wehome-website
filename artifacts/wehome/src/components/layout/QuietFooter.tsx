import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { fetchPlaces } from "@/lib/geo";
import { LanguageLinks } from "./LanguageLinks";

const link = "inline-flex min-h-11 items-center px-2 text-[15px] text-[#57534e] transition-colors hover:text-[#5C1428]";

/**
 * The end of the home page: one quiet line. Agencies, about, write to us, the legal pages, the cities that have listings today, the three languages.
 * The cities come from the reference and only those with at least one listing are shown: a link never leads to an empty page.
 */
export function QuietFooter() {
  const { t } = useTranslation();
  const { data: cities = [] } = useQuery({
    queryKey: ["geo", "footer-cities"],
    queryFn: () => fetchPlaces({ kind: "city", limit: 20 }),
    staleTime: 5 * 60_000,
    select: (all) => all.filter((c) => c.listings > 0),
  });

  return (
    <footer className="border-t border-[#e7e2d8] bg-[#FBF9F5] px-3 py-6 sm:px-6 lg:px-8">
      <nav aria-label="WeHome" className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-1 gap-y-0">
        <Link href="/partenaires" className={link}>
          {t("footer.agencies")}
        </Link>
        <Link href="/a-propos" className={link}>
          {t("footer.about")}
        </Link>
        <Link href="/contact" className={link}>
          {t("footer.write_us")}
        </Link>
        <Link href="/mentions-legales" className={link}>
          {t("footer.legal_notice")}
        </Link>
        <Link href="/conditions" className={link}>
          {t("footer.terms")}
        </Link>
        <Link href="/confidentialite" className={link}>
          {t("footer.privacy")}
        </Link>
        <Link href="/cookies" className={link}>
          {t("footer.cookies")}
        </Link>
        {cities.map((c) => (
          <Link key={c.slug} href={`/acheter/${c.slug}`} className={link}>
            {c.name}
          </Link>
        ))}
        <LanguageLinks className="ml-auto" />
      </nav>
    </footer>
  );
}
