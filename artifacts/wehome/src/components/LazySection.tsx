import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from "react";

/**
 * A section of a page that is only fetched and drawn when the visitor is about to reach it.
 * `lazySection(() => import("./X").then((m) => ({ default: m.X })), 640)` gives a component to use like `<X />`.
 * Until then it holds `minHeight` pixels of empty space, so the scrollbar and the sections around it do not jump. The load starts
 * 600 px before the section enters the screen, so a visitor who scrolls at a normal pace never sees the gap.
 */
export function lazySection(
  loader: () => Promise<{ default: ComponentType }>,
  minHeight: number
): ComponentType {
  const Lazy = lazy(loader);
  return function LazySection() {
    const ref = useRef<HTMLDivElement>(null);
    const [show, setShow] = useState(false);

    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      if (typeof IntersectionObserver === "undefined") {
        setShow(true);
        return;
      }
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setShow(true);
            io.disconnect();
          }
        },
        { rootMargin: "600px 0px" }
      );
      io.observe(el);
      return () => io.disconnect();
    }, []);

    if (!show) return <div ref={ref} style={{ minHeight }} aria-hidden />;
    return (
      <Suspense fallback={<div style={{ minHeight }} aria-hidden />}>
        <Lazy />
      </Suspense>
    );
  };
}
