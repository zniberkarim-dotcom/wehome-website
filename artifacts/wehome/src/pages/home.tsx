import { Navbar } from "@/components/layout/Navbar";
import { QuietFooter } from "@/components/layout/QuietFooter";
import { Hero } from "@/components/home/Hero";
import { ThreeHomes } from "@/components/home/ThreeHomes";
import { lazySection } from "@/components/LazySection";
import { SERVICES_PRO_ENABLED } from "@/lib/features";

// Hidden while SERVICES_PRO_ENABLED is false (src/lib/features.ts): fetched only when it is on and the visitor gets close to it.
const BeforeAfter = lazySection(
  () => import("@/components/home/BeforeAfter").then((m) => ({ default: m.BeforeAfter })),
  640
);

/** The home page: one window, one question. The first screen, three homes, a quiet footer. */
export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9F5]">
      <Navbar theme="dark" />
      <main className="flex-grow">
        <Hero />
        <ThreeHomes />
        {SERVICES_PRO_ENABLED && <BeforeAfter />}
      </main>
      <QuietFooter />
    </div>
  );
}
