import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { Menu, X, LogIn, LayoutDashboard, LogOut, ChevronDown, User, Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PRO_URL } from "@/lib/pro";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Logo } from "./Logo";
import { InstallApp } from "@/components/InstallApp";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import { useFavorites } from "@/hooks/useFavorites";

/** `theme` — declares what the header sits on, per page.
 *
 *  "dark"  — a dark hero/gradient sits behind the header: transparent bar, white text.
 *  "light" — the page has a light top: render the solid treatment instead.
 *
 *  Passed explicitly on every route so the choice is visible in each page rather than
 *  inherited silently. "light" pages measured 1.0–1.05:1 contrast under the old default,
 *  i.e. effectively invisible text. Enforced by a no-restricted-syntax rule in eslint.config.mjs. */
export function Navbar({ theme = "dark" }: { theme?: "dark" | "light" }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);
  const agentMenuRef = useRef<HTMLDivElement>(null);
  const [, navigate] = useLocation();
  const { t } = useTranslation();

  const { agent, loading } = useAuth();
  const { count: favoritesCount } = useFavorites();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close agent dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (agentMenuRef.current && !agentMenuRef.current.contains(e.target as Node)) {
        setAgentMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    setAgentMenuOpen(false);
    setMobileMenuOpen(false);
    await supabase.auth.signOut();
    navigate("/");
  };

  const navLinks: { name: string; href: string; external?: boolean }[] = [
    { name: t("nav.buy"), href: "/acheter" },
    { name: t("nav.rent"), href: "/louer" },
    { name: t("nav.terrains"), href: "/terrains" },
    { name: t("nav.sell"), href: "/publier" },
    { name: t("nav.estimate"), href: "/estimer" },
    { name: t("nav.financing"), href: "/financement" },
    { name: t("nav.agents"), href: "/agents" },
  ];

  // Appearance is solid whenever we are scrolled OR the page has no dark hero to sit on.
  // Height still follows scroll alone, so "light" pages keep their existing spacing.
  const solid = isScrolled || theme === "light";

  // Shared text styles for solid vs transparent nav
  const linkClass = cn(
    "text-sm font-medium transition-colors duration-200",
    solid
      ? "text-foreground/80 hover:text-primary"
      : "text-[rgba(255,255,255,0.92)] hover:text-white"
  );
  const linkStyle = !solid ? { textShadow: "0 1px 4px rgba(0,0,0,0.35)" } : undefined;

  return (
    <header
      className={cn(
        "fixed top-0 w-full z-50 transition-all duration-300 border-b",
        solid
          ? "bg-white/90 backdrop-blur-md border-border/50 shadow-sm"
          : "bg-transparent border-transparent",
        isScrolled ? "py-3" : "py-5"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center">
          {/* Logo */}
          <Link href="/" className="z-50 relative">
            <Logo
              height={36}
              className={cn(
                !solid && "drop-shadow-[0_1px_3px_rgba(0,0,0,0.3)]",
                // The coloured wordmark is unreadable on a dark header: white.
                !solid && !mobileMenuOpen && "brightness-0 invert"
              )}
            />
          </Link>

          {/* Desktop nav */}
          <nav className="hidden xl:flex items-center gap-6">
            {/* Nav links */}
            <div className="flex items-center gap-6">
              {navLinks.map((link) =>
                link.external ? (
                  <a
                    key={link.name}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                    style={linkStyle}
                  >
                    {link.name}
                  </a>
                ) : (
                  <Link key={link.name} href={link.href} className={linkClass} style={linkStyle}>
                    {link.name}
                  </Link>
                )
              )}
            </div>

            {/* CTAs */}
            <div className="flex items-center gap-2">
              {/* Favoris (with count badge) */}
              <Link
                href="/favoris"
                aria-label={t("nav.favorites_count", { count: favoritesCount })}
                className={cn(
                  "relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5",
                  solid
                    ? "text-foreground/80 hover:text-primary hover:bg-primary/5"
                    : "text-white/90 hover:text-white hover:bg-white/10"
                )}
                style={linkStyle}
              >
                <Heart size={20} className={favoritesCount > 0 ? "fill-current" : ""} />
                {favoritesCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shadow">
                    {favoritesCount > 99 ? "99+" : favoritesCount}
                  </span>
                )}
              </Link>
              <Link
                href="/publier"
                className="px-6 py-2.5 rounded-[6px] font-semibold text-sm bg-primary hover:bg-primary-hover text-primary-foreground shadow-md shadow-black/5 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
              >
                {t("nav.publish_property")}
              </Link>
              {/* Language switcher */}
              <LanguageSwitcher onDark={!solid} />
            </div>

            {/* Agent zone — separator + auth */}
            <div
              className={cn(
                "flex items-center pl-4",
                solid ? "border-l border-border/40" : "border-l border-white/20"
              )}
            >
              {loading ? null : agent ? (
                /* ── Logged-in state: dropdown ── */
                <div className="relative" ref={agentMenuRef}>
                  <button
                    onClick={() => setAgentMenuOpen((o) => !o)}
                    className={cn(
                      "flex items-center gap-1.5 text-sm font-medium transition-colors duration-200 rounded-lg px-2.5 py-1.5",
                      solid
                        ? "text-foreground/75 hover:text-primary hover:bg-primary/5"
                        : "text-white/85 hover:text-white hover:bg-white/10"
                    )}
                    style={linkStyle}
                  >
                    {/* Avatar or initials */}
                    {agent.photo_url ? (
                      <img
                        src={agent.photo_url}
                        alt={agent.prenom}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 bg-primary">
                        {agent.prenom?.[0]}
                        {agent.nom?.[0]}
                      </span>
                    )}
                    <span>{agent.prenom}</span>
                    <ChevronDown
                      size={13}
                      className={cn(
                        "transition-transform duration-200",
                        agentMenuOpen && "rotate-180"
                      )}
                    />
                  </button>

                  {/* Dropdown */}
                  <AnimatePresence>
                    {agentMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl border border-border/60 shadow-xl overflow-hidden z-50"
                      >
                        {/* Header */}
                        <div className="px-4 py-3 border-b border-border/40 bg-secondary/30">
                          <p className="text-xs text-muted-foreground font-medium">
                            {t("nav.logged_in_as")}
                          </p>
                          <p className="text-sm font-semibold text-foreground mt-0.5 truncate">
                            {agent.prenom} {agent.nom}
                          </p>
                        </div>
                        {/* Links */}
                        <div className="py-1">
                          {agent.role === "agent_partenaire" ? (
                            <a
                              href={PRO_URL}
                              onClick={() => setAgentMenuOpen(false)}
                              className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground/80 hover:bg-primary/5 hover:text-primary transition-colors"
                            >
                              <LayoutDashboard size={15} className="text-primary/70" />
                              {t("nav.my_portal")}
                            </a>
                          ) : (
                            <>
                              <Link
                                href="/dashboard"
                                onClick={() => setAgentMenuOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground/80 hover:bg-primary/5 hover:text-primary transition-colors"
                              >
                                <LayoutDashboard size={15} className="text-primary/70" />
                                {t("nav.my_dashboard")}
                              </Link>
                              <Link
                                href="/dashboard/proprietes"
                                onClick={() => setAgentMenuOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground/80 hover:bg-primary/5 hover:text-primary transition-colors"
                              >
                                <User size={15} className="text-primary/70" />
                                {t("nav.my_properties")}
                              </Link>
                            </>
                          )}
                        </div>
                        <div className="border-t border-border/40 py-1">
                          <button
                            onClick={handleSignOut}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-muted-foreground hover:bg-red-50 hover:text-red-600 transition-colors"
                          >
                            <LogOut size={15} />
                            {t("nav.logout")}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                /* ── Logged-out state: portal link ── */
                <a
                  href={PRO_URL}
                  className={cn(
                    "flex items-center gap-1.5 text-sm font-medium transition-colors duration-200",
                    solid
                      ? "text-foreground/55 hover:text-primary"
                      : "text-white/70 hover:text-white"
                  )}
                  style={linkStyle}
                >
                  <LogIn size={14} />
                  <span>{t("nav.agent_portal")}</span>
                </a>
              )}
            </div>
          </nav>

          {/* Mobile burger */}
          <button
            className={cn(
              "xl:hidden p-2 z-50 relative",
              !solid && !mobileMenuOpen ? "text-white" : "text-foreground"
            )}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={t("nav.open_menu")}
            data-modal-toggle="mobile-menu"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            data-modal="mobile-menu"
            className="absolute top-0 left-0 w-full h-[100dvh] bg-background border-b border-border/50 shadow-sm xl:hidden pt-20 flex flex-col"
          >
            {/* Only this part scrolls, so nothing passes under the logo. */}
            <div
              data-modal-scroll
              className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-10 flex flex-col gap-4"
            >
              {navLinks.map((link) =>
                link.external ? (
                  <a
                    key={link.name}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-2xl font-display font-semibold text-foreground py-4 border-b border-border/50"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {link.name}
                  </a>
                ) : (
                  <Link
                    key={link.name}
                    href={link.href}
                    className="text-2xl font-display font-semibold text-foreground py-4 border-b border-border/50"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {link.name}
                  </Link>
                )
              )}

              <Link
                href="/favoris"
                className="mt-4 px-6 py-4 rounded-xl font-bold text-center border border-border bg-card flex items-center justify-center gap-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Heart
                  size={18}
                  className={favoritesCount > 0 ? "fill-primary text-primary" : ""}
                />
                {t("nav.my_favorites")}
                {favoritesCount > 0 && (
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-primary text-white text-xs font-bold">
                    {favoritesCount}
                  </span>
                )}
              </Link>
              <Link
                href="/publier"
                className="px-6 py-4 rounded-xl font-bold text-center bg-primary text-primary-foreground shadow-lg"
                onClick={() => setMobileMenuOpen(false)}
              >
                {t("nav.publish_property")}
              </Link>

              {/* Language switcher (mobile) */}
              <div className="flex items-center justify-between px-1 py-3 border-t border-border/40 mt-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {t("nav.language")}
                </span>
                <LanguageSwitcher />
              </div>

              <InstallApp className="px-1 text-muted-foreground" />

              {/* Agent zone — mobile */}
              <div className="mt-2 border-t border-border/40 pt-4">
                {!loading &&
                  (agent ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-3 mb-2">
                        {agent.photo_url ? (
                          <img
                            src={agent.photo_url}
                            alt={agent.prenom}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <span className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white bg-primary">
                            {agent.prenom?.[0]}
                            {agent.nom?.[0]}
                          </span>
                        )}
                        <div>
                          <p className="font-semibold text-foreground">
                            {agent.prenom} {agent.nom}
                          </p>
                          <p className="text-xs text-muted-foreground">{t("nav.agent_role")}</p>
                        </div>
                      </div>
                      <Link
                        href="/dashboard"
                        className="flex items-center gap-2 py-3 text-base font-semibold text-foreground hover:text-primary transition-colors"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <LayoutDashboard size={18} />
                        {t("nav.my_dashboard")}
                      </Link>
                      <Link
                        href="/dashboard/proprietes"
                        className="flex items-center gap-2 py-3 text-base font-semibold text-foreground hover:text-primary transition-colors"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <User size={18} />
                        {t("nav.my_properties")}
                      </Link>
                      <button
                        onClick={handleSignOut}
                        className="flex items-center gap-2 py-3 text-base font-semibold text-red-500 hover:text-red-600 transition-colors"
                      >
                        <LogOut size={18} />
                        {t("nav.logout")}
                      </button>
                    </div>
                  ) : (
                    <a
                      href={PRO_URL}
                      className="flex items-center gap-2 py-3 text-base font-semibold text-muted-foreground hover:text-primary transition-colors"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <LogIn size={18} />
                      {t("nav.agent_portal")}
                    </a>
                  ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
