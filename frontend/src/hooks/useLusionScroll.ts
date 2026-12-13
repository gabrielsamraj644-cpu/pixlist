import { useEffect, useRef, useState, useCallback } from "react";

/**
 * Lusion inertial page scroll.
 *
 * Wheel input is damped through a rAF lerp (target vs current Y) so the
 * whole window glides Stage 01 -> 02 -> 03 with no scroll-snap trapping.
 * Native scroll (scrollbar drag, keyboard, touch) re-syncs the targets
 * whenever the animation loop is idle. Horizontal archive tracks,
 * textareas/selects and the full-screen menu keep native scrolling.
 * Under prefers-reduced-motion nothing is hijacked: wheel/keyboard stay
 * native and programmatic jumps are instant.
 */
export function useLusionScroll(enabled: boolean) {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeStage, setActiveStage] = useState<0 | 1 | 2>(0);
  const targetYRef = useRef(0);
  const currentYRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const isAnimatingRef = useRef(false);
  const reducedRef = useRef(false);

  const getMaxScroll = () =>
    Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

  const updateMetrics = useCallback((y: number) => {
    const max = getMaxScroll();
    const progress = Math.min(1, Math.max(0, y / max));
    setScrollProgress(progress);

    if (progress < 0.32) setActiveStage(0);
    else if (progress < 0.72) setActiveStage(1);
    else setActiveStage(2);
  }, []);

  const startLoop = useCallback(() => {
    if (isAnimatingRef.current) return;
    isAnimatingRef.current = true;

    const tick = () => {
      const diff = targetYRef.current - currentYRef.current;
      currentYRef.current += diff * 0.085;

      if (Math.abs(diff) < 0.4) {
        currentYRef.current = targetYRef.current;
        window.scrollTo(0, currentYRef.current);
        updateMetrics(currentYRef.current);
        isAnimatingRef.current = false;
        rafRef.current = null;
        return;
      }

      window.scrollTo(0, currentYRef.current);
      updateMetrics(currentYRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [updateMetrics]);

  const scrollToSection = useCallback(
    (elementId: string) => {
      const el = document.getElementById(elementId);
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const target = Math.min(getMaxScroll(), Math.max(0, top));
      if (reducedRef.current) {
        targetYRef.current = target;
        currentYRef.current = target;
        window.scrollTo(0, target);
        updateMetrics(target);
        return;
      }
      targetYRef.current = target;
      currentYRef.current = window.scrollY;
      updateMetrics(window.scrollY);
      startLoop();
    },
    [startLoop, updateMetrics],
  );

  useEffect(() => {
    reducedRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!enabled) return;

    currentYRef.current = window.scrollY;
    targetYRef.current = window.scrollY;
    updateMetrics(window.scrollY);

    const onWheel = (e: WheelEvent) => {
      if (reducedRef.current) return;
      const target = e.target as HTMLElement | null;
      // Do not hijack scrolling inside textareas, dropdowns, the menu, or
      // horizontal archive tracks marked data-native-scroll.
      if (
        target?.closest(
          "textarea, select, [data-native-scroll], .lusion-menu",
        )
      )
        return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      e.preventDefault();
      const max = getMaxScroll();
      // Normalize wheel delta across mouse wheels & high-res trackpads
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      targetYRef.current = Math.min(
        max,
        Math.max(0, targetYRef.current + delta * 0.9),
      );
      startLoop();
    };

    const onNativeScroll = () => {
      // Sync if user drags scrollbar, uses keyboard, or touches screen
      if (!isAnimatingRef.current) {
        currentYRef.current = window.scrollY;
        targetYRef.current = window.scrollY;
        updateMetrics(window.scrollY);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onNativeScroll, { passive: true });

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onNativeScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      isAnimatingRef.current = false;
    };
  }, [enabled, startLoop, updateMetrics]);

  return { scrollProgress, activeStage, scrollToSection };
}
