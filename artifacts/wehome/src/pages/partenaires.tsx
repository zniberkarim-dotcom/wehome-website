import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Globe, Tag, ShieldCheck, ChevronDown, ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Link } from "wouter";
import { AGENCY_CONTACT_URL, CRM_SIGNUP_URL } from "@/lib/pro";
import { unsplashSrcSet, unsplashUrl } from "@/lib/images";

const PARTENAIRES_HERO = "https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1920&q=80";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function FadeIn({
  children,
  delay = 0,
  className = "",
  from = "bottom",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  from?: "bottom" | "left" | "right" | "none";
}) {
  const initial =
    from === "none"
      ? { opacity: 0 }
      : from === "left"
        ? { opacity: 0, x: -24 }
        : from === "right"
          ? { opacity: 0, x: 24 }
          : { opacity: 0, y: 24 };
  return (
    <motion.div
      initial={initial}
      whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once: true, margin: "-64px" }}
      transition={{ duration: 0.68, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Overline({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-xs font-bold tracking-[0.2em] uppercase mb-4"
      style={{ color: "hsl(var(--primary))" }}
    >
      {children}
    </p>
  );
}

// ─── FAQ data — Q/A keys translated via i18next ─────────────────────────────

const FAQ = [
  { qKey: "partenaires.faq_1_q", aKey: "partenaires.faq_1_a" },
  { qKey: "partenaires.faq_2_q", aKey: "partenaires.faq_2_a" },
  { qKey: "partenaires.faq_3_q", aKey: "partenaires.faq_3_a" },
  { qKey: "partenaires.faq_4_q", aKey: "partenaires.faq_4_a" },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PartenairesPage() {
  const { t } = useTranslation();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <Navbar theme="dark" />

      {/* ══════════════════════════════════════════════════════════
          HERO
      ══════════════════════════════════════════════════════════ */}
      {
        <section className="relative min-h-[80vh] flex flex-col items-center justify-center pt-28 pb-20 overflow-hidden">
          <div className="absolute inset-0 z-0">
            <img
              src={unsplashUrl(PARTENAIRES_HERO, 960, 65)}
              srcSet={unsplashSrcSet(PARTENAIRES_HERO, [640, 960, 1440, 1920], 65)}
              sizes="100vw"
              alt="Bureau professionnel"
              className="w-full h-full object-cover object-center"
              loading="eager"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(0,0,0,0.70) 0%, rgba(0,0,0,0.48) 55%, rgba(0,0,0,0.72) 100%)",
              }}
            />
          </div>

          <div className="relative z-10 text-center max-w-3xl mx-auto px-4">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="inline-flex items-center gap-2 mb-8 px-4 py-2 rounded-full"
              style={{
                background: "rgba(139,26,46,0.25)",
                border: "1px solid rgba(139,26,46,0.5)",
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full animate-pulse"
                style={{ background: "hsl(var(--primary))" }}
              />
              <span className="text-xs font-bold tracking-widest text-white/80 uppercase">
                {t("partenaires.hero_badge")}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="font-display font-bold text-white leading-[1.08] tracking-tight mb-7"
              style={{
                fontSize: "clamp(2.2rem, 5.5vw, 4.2rem)",
                textShadow: "0 2px 20px rgba(0,0,0,0.5)",
              }}
            >
              {t("partenaires.hero_title_line1")}
              <br className="hidden sm:block" /> {t("partenaires.hero_title_line2")}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.45 }}
              className="text-base md:text-lg font-light leading-relaxed mb-10 max-w-2xl mx-auto"
              style={{ color: "rgba(255,255,255,0.70)" }}
            >
              {t("partenaires.hero_subtitle")}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.58 }}
            >
              <Link
                href={AGENCY_CONTACT_URL}
                className="inline-flex items-center gap-2 px-9 py-4 rounded-2xl font-bold text-base text-white hover:-translate-y-1 transition-all duration-300"
                style={{
                  background: "hsl(var(--primary))",
                  boxShadow: "0 8px 32px rgba(139,26,46,0.5)",
                }}
              >
                {t("partenaires.hero_cta")}
                <ArrowRight size={18} />
              </Link>
            </motion.div>
          </div>
        </section>
      }

      {/* ══════════════════════════════════════════════════════════
          WHAT AGENTS GET
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-white py-24 md:py-32">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 lg:px-8">
          <FadeIn className="max-w-2xl mb-16">
            <Overline>{t("partenaires.what_overline")}</Overline>
            <h2
              className="font-display font-bold text-foreground leading-tight"
              style={{ fontSize: "clamp(1.9rem, 4vw, 3rem)" }}
            >
              {t("partenaires.what_title_line1")}
              <br />
              {t("partenaires.what_title_line2")}
            </h2>
          </FadeIn>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: Globe,
                title: t("partenaires.what1_title"),
                body: t("partenaires.what1_body"),
                delay: 0,
              },
              {
                icon: Tag,
                title: t("partenaires.what2_title"),
                body: t("partenaires.what2_body"),
                delay: 0.1,
              },
              {
                icon: ShieldCheck,
                title: t("partenaires.what3_title"),
                body: t("partenaires.what3_body"),
                delay: 0.2,
              },
            ].map(({ icon: Icon, title, body, delay }) => (
              <FadeIn key={title} delay={delay}>
                <div className="flex flex-col gap-5 p-8 rounded-3xl border border-border/60 hover:border-primary/25 hover:shadow-xl transition-all duration-400 h-full">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{ background: "rgba(139,26,46,0.08)" }}
                  >
                    <Icon size={22} style={{ color: "hsl(var(--primary))" }} />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-foreground text-xl mb-3">{title}</h3>
                    <p className="text-muted-foreground text-sm leading-[1.8]">{body}</p>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          SIGN UP (open: the agency creates its account in the CRM)
      ══════════════════════════════════════════════════════════ */}
      <section className="py-20 md:py-28" style={{ background: "#f7f6f5" }}>
        <div className="max-w-xl mx-auto px-4 sm:px-6">
          <FadeIn className="text-center">
            <Overline>{t("partenaires.signup_overline")}</Overline>
            <h2 className="font-display font-bold text-foreground text-3xl md:text-4xl mb-3">
              {t("partenaires.signup_title")}
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed mb-8">
              {t("partenaires.signup_subtitle")}
            </p>
            <Link
              href={AGENCY_CONTACT_URL}
              className="inline-flex items-center gap-2 px-9 py-4 rounded-2xl font-bold text-base text-white hover:-translate-y-1 transition-all duration-300"
              style={{
                background: "hsl(var(--primary))",
                boxShadow: "0 8px 32px rgba(139,26,46,0.35)",
              }}
            >
              {t("partenaires.signup_cta")}
              <ArrowRight size={18} />
            </Link>
            <p className="text-xs text-muted-foreground mt-4">{t("partenaires.signup_note")}</p>
            <p className="text-sm text-muted-foreground mt-8">
              {t("partenaires.signup_indep")}{" "}
              <a
                href={CRM_SIGNUP_URL}
                className="font-semibold text-primary underline underline-offset-4"
              >
                {t("partenaires.signup_indep_cta")}
              </a>
            </p>
          </FadeIn>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          FAQ
      ══════════════════════════════════════════════════════════ */}
      <section className="bg-white py-24 md:py-32">
        <div className="max-w-3xl mx-auto px-6 sm:px-10 lg:px-8">
          <FadeIn className="text-center mb-14">
            <h2 className="font-display font-bold text-foreground text-3xl md:text-4xl">
              {t("partenaires.faq_title")}
            </h2>
          </FadeIn>

          <div className="space-y-3">
            {FAQ.map(({ qKey, aKey }, i) => (
              <FadeIn key={i} delay={i * 0.06}>
                <div className="border border-border/60 rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left hover:bg-secondary/30 transition-colors"
                  >
                    <span className="font-semibold text-foreground text-sm leading-snug">
                      {t(qKey)}
                    </span>
                    <motion.div
                      animate={{ rotate: openFaq === i ? 180 : 0 }}
                      transition={{ duration: 0.25 }}
                      className="shrink-0"
                    >
                      <ChevronDown size={18} className="text-muted-foreground" />
                    </motion.div>
                  </button>
                  <AnimatePresence initial={false}>
                    {openFaq === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-5 text-muted-foreground text-sm leading-[1.75] border-t border-border/40 pt-4">
                          {t(aKey)}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════
          CLOSING CTA
      ══════════════════════════════════════════════════════════ */}
      <section className="py-24 md:py-32 text-center" style={{ background: "#0a0a0a" }}>
        <FadeIn from="none" className="max-w-2xl mx-auto px-6">
          <h2
            className="font-display font-bold text-white leading-tight mb-4"
            style={{ fontSize: "clamp(1.8rem, 4vw, 2.8rem)" }}
          >
            {t("partenaires.closing_title_line1")}
            <br />
            {t("partenaires.closing_title_line2")}
          </h2>
          <p className="text-white/50 text-lg mb-10">{t("partenaires.closing_subtitle")}</p>
          <Link
            href={AGENCY_CONTACT_URL}
            className="inline-flex items-center gap-2 px-9 py-4 rounded-2xl font-bold text-base text-white hover:-translate-y-1 transition-all duration-300"
            style={{
              background: "hsl(var(--primary))",
              boxShadow: "0 8px 32px rgba(139,26,46,0.45)",
            }}
          >
            <ArrowRight size={18} />
            {t("partenaires.hero_cta")}
          </Link>
        </FadeIn>
      </section>

      <Footer />
    </div>
  );
}
