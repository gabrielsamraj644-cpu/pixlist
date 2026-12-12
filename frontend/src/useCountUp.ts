import { useEffect, useRef, useState } from "react";
import { MOTION } from "./motion";

/**
 * Display-only number count-up: animates between values over
 * MOTION.countUp (700ms) with an ease-out curve. Jumps straight to the
 * value under reduced motion. Presentation only — callers keep using
 * the real value for logic.
 */
export function useCountUp(
  value: number,
  duration = MOTION.countUp,
  initialFrom?: number,
): number {
  const [display, setDisplay] = useState(initialFrom ?? value);
  const previousRef = useRef(initialFrom ?? value);

  useEffect(() => {
    const from = previousRef.current;
    const to = value;
    previousRef.current = value;
    if (from === to) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(to);
      return;
    }
    const startedAt = performance.now();
    const interval = window.setInterval(() => {
      const progress = Math.min(
        1,
        (performance.now() - startedAt) / duration,
      );
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress >= 1) window.clearInterval(interval);
    }, 16);
    return () => window.clearInterval(interval);
  }, [value, duration]);

  return display;
}
