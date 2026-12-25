import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { AuthProvider } from "@/context/AuthContext";
import "@/lib/i18n"; // initialise i18next (FR/EN/ZH) — must run before any t() call
import NetworkPage from "@/pages/network";
import HomePage from "@/pages/home";
import BiensPage from "@/pages/biens";
import BienPage from "@/pages/bien";
import NotFound from "@/pages/not-found";
// Auth
import LoginPage from "@/pages/auth/login";
// Dashboard
import DashboardIndexPage from "@/pages/dashboard/index";
import DashboardProfilePage from "@/pages/dashboard/profile";
import DashboardPropertiesPage from "@/pages/dashboard/proprietes/index";
import DashboardPropertyEditPage from "@/pages/dashboard/proprietes/edit";
// Public agent pages
import AgentsPage from "@/pages/agents/index";
import AgentProfilePage from "@/pages/agents/slug";
import AProposPage from "@/pages/a-propos";
import EstimerPage from "@/pages/estimer";
import FinancementPage from "@/pages/financement";
import FavorisPage from "@/pages/favoris";
import PublierPage from "@/pages/publier";
import PartenairesPage from "@/pages/partenaires";
import ContactPage from "@/pages/contact";
import ServicesProPage from "@/pages/services-pro";
import WeOfficePage from "@/pages/weoffice";
// Legal
import MentionsLegalesPage from "@/pages/legal/mentions-legales";
import ConditionsPage from "@/pages/legal/conditions";
import ConfidentialitePage from "@/pages/legal/confidentialite";
import CookiesPage from "@/pages/legal/cookies";
// Espace Agent portal
import { PRO_URL } from "@/lib/pro";
import EspaceAgentPage from "@/pages/espace-agent/index";
import PortalLoginPage from "@/pages/espace-agent/login";
import PortalDashboardHome from "@/pages/espace-agent/dashboard/index";
import PortalBiensPage from "@/pages/espace-agent/dashboard/biens";
import PortalLeadsPage from "@/pages/espace-agent/dashboard/leads";
import PortalPerformancePage from "@/pages/espace-agent/dashboard/performance";
import PortalProfilPage from "@/pages/espace-agent/dashboard/profil";

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);
  return null;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: false,
    },
  },
});

/** Listens to Supabase Realtime and refreshes property queries automatically */
function RealtimeSync() {
  const qc = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel("properties-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "properties" }, () => {
        qc.invalidateQueries({ queryKey: ["properties"] });
        qc.invalidateQueries({ queryKey: ["featured-properties"] });
        qc.invalidateQueries({ queryKey: ["property"] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);

  return null;
}

/** Leaves the website for the CRM ("Espace pro"). A full page load, not a router navigation. */
function ToPro() {
  useEffect(() => {
    window.location.replace(PRO_URL);
  }, []);
  return null;
}

/** Leaves the website for the CRM sign-up (CRM_SIGNUP_URL in lib/pro.ts is the same address). A full page load, like ToPro. */
function ToSignup() {
  useEffect(() => {
    window.location.replace(`${PRO_URL}/inscription`);
  }, []);
  return null;
}

function RedirectTo({ to }: { to: string }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    navigate(to, { replace: true });
  }, []);
  return null;
}

function Router() {
  return (
    <Switch>
      {/* Public site */}
      <Route path="/" component={HomePage} />
      <Route path="/biens" component={BiensPage} />
      {/* Clean place URLs, ready for SEO pages: /acheter/casablanca/maarif, /louer/rabat */}
      <Route path="/acheter" component={BiensPage} />
      <Route path="/acheter/:ville" component={BiensPage} />
      <Route path="/acheter/:ville/:quartier" component={BiensPage} />
      <Route path="/louer" component={BiensPage} />
      <Route path="/louer/:ville" component={BiensPage} />
      <Route path="/louer/:ville/:quartier" component={BiensPage} />
      <Route path="/bien/:id" component={BienPage} />
      <Route path="/network" component={NetworkPage} />
      <Route path="/a-propos" component={AProposPage} />
      <Route path="/estimer" component={EstimerPage} />
      <Route path="/financement" component={FinancementPage} />
      <Route path="/favoris" component={FavorisPage} />
      <Route path="/partenaires" component={PartenairesPage} />
      <Route path="/services-pro" component={ServicesProPage} />
      <Route path="/services" component={ServicesProPage} />
      <Route path="/weoffice" component={WeOfficePage} />
      <Route path="/entreprises" component={WeOfficePage} />
      <Route path="/bureaux" component={WeOfficePage} />

      {/* Legal */}
      <Route path="/mentions-legales" component={MentionsLegalesPage} />
      <Route path="/conditions" component={ConditionsPage} />
      <Route path="/confidentialite" component={ConfidentialitePage} />
      <Route path="/cookies" component={CookiesPage} />
      <Route path="/contact" component={ContactPage} />

      {/* Espace Agent portal */}
      {/* "Espace pro": the CRM is the only pro tool. Every old /espace-agent URL leads there.
          The portal code is kept, unlinked, under /portail-legacy until the CRM wizard is confirmed in use; then it is deleted. */}
      <Route path="/espace-agent/inscription" component={ToSignup} />
      <Route path="/espace-agent" component={ToPro} />
      <Route path="/espace-agent/:rest*" component={ToPro} />
      <Route path="/portail-legacy" component={EspaceAgentPage} />
      <Route path="/portail-legacy/login" component={PortalLoginPage} />
      <Route path="/portail-legacy/dashboard" component={PortalDashboardHome} />
      <Route path="/portail-legacy/dashboard/biens" component={PortalBiensPage} />
      <Route path="/portail-legacy/dashboard/leads" component={PortalLeadsPage} />
      <Route path="/portail-legacy/dashboard/performance" component={PortalPerformancePage} />
      <Route path="/portail-legacy/dashboard/profil" component={PortalProfilPage} />
      <Route path="/publier" component={PublierPage} />
      <Route path="/vendre" component={PublierPage} />

      {/* Agent directory (public) */}
      <Route path="/agents" component={AgentsPage} />
      <Route path="/agents/:slug" component={AgentProfilePage} />

      {/* Auth */}
      <Route path="/auth/login" component={LoginPage} />
      <Route path="/auth/signup" component={ToSignup} />

      {/* Dashboard (protected — each page checks auth internally) */}
      <Route path="/dashboard" component={DashboardIndexPage} />
      <Route path="/dashboard/agent" component={DashboardProfilePage} />
      <Route path="/dashboard/proprietes" component={DashboardPropertiesPage} />
      <Route path="/dashboard/proprietes/:id" component={DashboardPropertyEditPage} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <ScrollToTop />
            <RealtimeSync />
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
