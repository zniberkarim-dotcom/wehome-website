import { RouteMeta } from "@/components/RouteMeta";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { AuthProvider } from "@/context/AuthContext";
import "@/lib/i18n"; // initialise i18next (FR/EN/ZH) — must run before any t() call
import HomePage from "@/pages/home";
import NotFound from "@/pages/not-found";
import { PRO_URL } from "@/lib/pro";
import { SERVICES_PRO_ENABLED } from "@/lib/features";

// Every page except the home page is fetched when the visitor goes there, so the first load carries the shell and the page being asked for.
const NetworkPage = lazy(() => import("@/pages/network"));
const BiensPage = lazy(() => import("@/pages/biens"));
const TerrainsPage = lazy(() => import("@/pages/terrains"));
const BienPage = lazy(() => import("@/pages/bien"));
const LoginPage = lazy(() => import("@/pages/auth/login"));
const DashboardIndexPage = lazy(() => import("@/pages/dashboard/index"));
const DashboardProfilePage = lazy(() => import("@/pages/dashboard/profile"));
const DashboardPropertiesPage = lazy(() => import("@/pages/dashboard/proprietes/index"));
const DashboardPropertyEditPage = lazy(() => import("@/pages/dashboard/proprietes/edit"));
const AgentsPage = lazy(() => import("@/pages/agents/index"));
const AgentProfilePage = lazy(() => import("@/pages/agents/slug"));
const AProposPage = lazy(() => import("@/pages/a-propos"));
const EstimerPage = lazy(() => import("@/pages/estimer"));
const FinancementPage = lazy(() => import("@/pages/financement"));
const FavorisPage = lazy(() => import("@/pages/favoris"));
const PublierPage = lazy(() => import("@/pages/publier"));
const PartenairesPage = lazy(() => import("@/pages/partenaires"));
const ContactPage = lazy(() => import("@/pages/contact"));
const ServicesProPage = lazy(() => import("@/pages/services-pro"));
const WeOfficePage = lazy(() => import("@/pages/weoffice"));
const MentionsLegalesPage = lazy(() => import("@/pages/legal/mentions-legales"));
const ConditionsPage = lazy(() => import("@/pages/legal/conditions"));
const ConfidentialitePage = lazy(() => import("@/pages/legal/confidentialite"));
const CookiesPage = lazy(() => import("@/pages/legal/cookies"));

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

/** The live refresh opens a socket to the database: it waits until the page has finished loading and the main thread is quiet. */
function DeferredRealtimeSync() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 3000);
    return () => window.clearTimeout(id);
  }, []);
  return ready ? <RealtimeSync /> : null;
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

function ToPublier() {
  return <RedirectTo to="/publier" />;
}

function Router() {
  return (
    <Switch>
      {/* Public site */}
      <Route path="/" component={HomePage} />
      <Route path="/biens" component={BiensPage} />
      <Route path="/terrains" component={TerrainsPage} />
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
      {/* Services Pro: hidden while SERVICES_PRO_ENABLED is false (src/lib/features.ts); the visitor lands on /publier. */}
      <Route path="/services-pro" component={SERVICES_PRO_ENABLED ? ServicesProPage : ToPublier} />
      <Route path="/services" component={SERVICES_PRO_ENABLED ? ServicesProPage : ToPublier} />
      <Route path="/weoffice" component={WeOfficePage} />
      <Route path="/entreprises" component={WeOfficePage} />
      <Route path="/bureaux" component={WeOfficePage} />

      {/* Legal */}
      <Route path="/mentions-legales" component={MentionsLegalesPage} />
      <Route path="/conditions" component={ConditionsPage} />
      <Route path="/confidentialite" component={ConfidentialitePage} />
      <Route path="/cookies" component={CookiesPage} />
      <Route path="/contact" component={ContactPage} />

      {/* "Espace pro": the CRM is the only pro tool. Every old /espace-agent URL leads there (the website's own portal, /portail-legacy, is deleted). */}
      <Route path="/espace-agent/inscription" component={ToSignup} />
      <Route path="/espace-agent" component={ToPro} />
      <Route path="/espace-agent/:rest*" component={ToPro} />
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
            <RouteMeta />
            <DeferredRealtimeSync />
            <Suspense fallback={<div className="min-h-screen bg-background" />}>
              <Router />
            </Suspense>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
