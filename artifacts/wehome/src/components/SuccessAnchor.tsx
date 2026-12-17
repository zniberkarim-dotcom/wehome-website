import { useEffect, useRef, type ReactNode } from "react";

/**
 * Wraps a form's success card: when it appears, bring its top into view.
 * Runs on mount, so it also works after an AnimatePresence exit. The scroll
 * margin keeps the card clear of the fixed navbar.
 */
export function SuccessAnchor({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  return (
    <div ref={ref} className="scroll-mt-24">
      {children}
    </div>
  );
}
