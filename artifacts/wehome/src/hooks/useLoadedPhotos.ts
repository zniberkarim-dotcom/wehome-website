import { useEffect, useRef, useState } from "react";

/**
 * Which photos of a gallery to put in the page.
 *
 * The galleries stack every photo on top of each other and fade between them, so the browser used to download them all, even the ones
 * nobody swipes to. Now only the first photo is loaded; once the visitor moves, the photo they land on and the next one are added
 * (so the next swipe is instant). Photos already added stay.
 */
export function useLoadedPhotos(current: number, count: number): Set<number> {
  const [loaded, setLoaded] = useState<Set<number>>(() => new Set([0]));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (count === 0) return;
    setLoaded((prev) => {
      const next = new Set(prev);
      next.add(current);
      next.add((current + 1) % count);
      return next.size === prev.size ? prev : next;
    });
  }, [current, count]);
  return loaded;
}
