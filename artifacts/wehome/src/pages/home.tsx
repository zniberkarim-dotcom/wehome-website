import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/home/Hero";
import { StatsBar } from "@/components/home/StatsBar";
import { lazySection } from "@/components/LazySection";
import { SERVICES_PRO_ENABLED } from "@/lib/features";

// Everything under the first screen is fetched when the visitor gets close to it, not with the page.
const FeaturedProperties = lazySection(
  () => import("@/components/home/FeaturedProperties").then((m) => ({ default: m.FeaturedProperties })),
  720
);
const HowItWorks = lazySection(
  () => import("@/components/home/HowItWorks").then((m) => ({ default: m.HowItWorks })),
  600
);
const Services = lazySection(
  () => import("@/components/home/Services").then((m) => ({ default: m.Services })),
  600
);
const BeforeAfter = lazySection(
  () => import("@/components/home/BeforeAfter").then((m) => ({ default: m.BeforeAfter })),
  640
);
const Ecosystem = lazySection(
  () => import("@/components/home/Ecosystem").then((m) => ({ default: m.Ecosystem })),
  700
);
const PepiteDuMois = lazySection(
  () => import("@/components/home/PepiteDuMois").then((m) => ({ default: m.PepiteDuMois })),
  600
);
const WhyChooseUs = lazySection(
  () => import("@/components/home/WhyChooseUs").then((m) => ({ default: m.WhyChooseUs })),
  640
);
const CtaSection = lazySection(
  () => import("@/components/home/CtaSection").then((m) => ({ default: m.CtaSection })),
  420
);

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar theme="dark" />
      <main className="flex-grow">
        <Hero />
        <StatsBar />
        <FeaturedProperties />
        <HowItWorks />
        <Services />
        {SERVICES_PRO_ENABLED && <BeforeAfter />}
        <Ecosystem />
        <PepiteDuMois />
        <WhyChooseUs />
        <CtaSection />
      </main>
      <Footer />
    </div>
  );
}
