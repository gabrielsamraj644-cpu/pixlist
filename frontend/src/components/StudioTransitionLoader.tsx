import { useEffect, useRef, useState } from "react";
import { PixlistLogo } from "./PixlistLogo";

export type LoaderMode = "boot" | "switch";

/** Covered time before the curved curtain starts leaving (reduced motion
 *  keeps a shorter, fade-only hold). Mirrored in motion.ts — keep in sync. */
export const LOADER_ENTER_MS = 2050;
export const LOADER_EXIT_MS = 750;
export const LOADER_TOTAL_MS = 2850;
/** Moment the swap happens behind the opaque curtain (no unstyled flash). */
export const LOADER_COMMIT_MS = 400;
/** Counter runs 00 → 100 before the curtain starts leaving. */
const COUNTER_MS = 1950;

const MODE_LABEL: Record<"boot" | "lusion" | "frost", string> = {
  boot: "Resale Studio",
  lusion: "Lusion Studio",
  frost: "Frost Workspace",
};

/**
 * Alabaster viewfinder lock-on loader: four obsidian brackets contract around
 * the mark (camera focus), a cobalt dot blinks once when locked, then the
 * whole alabaster sheet peels upward behind a curved SVG skirt. Runs on boot
 * and on every theme switch; the theme commit fires at 400ms, fully covered.
 */
export function StudioTransitionLoader({
  mode,
  target,
  onCommit,
  onDone,
}: {
  mode: LoaderMode;
  target?: "frost" | "lusion";
  /** Fired at ~400ms, safely under the opaque sheet. */
  onCommit?: () => void;
  /** Fired once the curved wipe has completed (~2850ms). */
  onDone: () => void;
}) {
  const [count, setCount] = useState(0);
  const [locked, setLocked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const commitRef = useRef(onCommit);
  const doneRef = useRef(onDone);
  commitRef.current = onCommit;
  doneRef.current = onDone;

  const modeLabel = MODE_LABEL[mode === "boot" ? "boot" : (target ?? "lusion")];

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timers: number[] = [];
    let frames: number[] = [];

    if (reduced) {
      // No contraction sweep and no slide: locked frame, then a quiet fade.
      setLocked(true);
      setCount(100);
      timers.push(window.setTimeout(() => commitRef.current?.(), 120));
      timers.push(window.setTimeout(() => setLeaving(true), 1200));
      timers.push(window.setTimeout(() => doneRef.current(), 1900));
      return () => timers.forEach((t) => window.clearTimeout(t));
    }

    // Brackets start wide; contract on the next painted frame (0 → 1100ms).
    frames.push(
      requestAnimationFrame(() => {
        frames.push(requestAnimationFrame(() => setLocked(true)));
      }),
    );

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNTER_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      setCount(Math.min(100, Math.floor(eased * 100)));
      if (t < 1) frames.push(requestAnimationFrame(tick));
      else setCount(100);
    };
    frames.push(requestAnimationFrame(tick));

    timers.push(window.setTimeout(() => commitRef.current?.(), LOADER_COMMIT_MS));
    timers.push(window.setTimeout(() => setLeaving(true), LOADER_ENTER_MS));
    timers.push(window.setTimeout(() => doneRef.current(), LOADER_TOTAL_MS));

    return () => {
      frames.forEach((f) => cancelAnimationFrame(f));
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const label = String(count).padStart(2, "0");

  return (
    <div
      className={`studio-loader${leaving ? " is-leaving" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={modeLabel}
    >
      <div className="studio-loader-crosshair" aria-hidden="true" />

      <div className="studio-loader-center">
        <div
          className={`studio-loader-frame${locked ? " is-locked" : ""}`}
          aria-hidden="true"
        >
          <span className="studio-loader-bracket studio-loader-bracket--tl" />
          <span className="studio-loader-bracket studio-loader-bracket--tr" />
          <span className="studio-loader-bracket studio-loader-bracket--bl" />
          <span className="studio-loader-bracket studio-loader-bracket--br" />
          <span className="studio-loader-focus" />
          <PixlistLogo size={42} variant="dark" showWordmark={false} festive />
        </div>
        <div className="studio-loader-wordmark">Pixlist</div>
        <div className="studio-loader-mode">{modeLabel}</div>
      </div>

      <div className="studio-loader-tagleft" aria-hidden="true">
        {count >= 85 ? "Frame 01 // Locked" : "Frame 01 // Ready"}
      </div>

      <div className="studio-loader-countwrap" aria-hidden="true">
        <span className="studio-loader-counter">{label}</span>
        <span className="studio-loader-track">
          <span
            className="studio-loader-fill"
            style={{ transform: `scaleX(${count / 100})` }}
          />
        </span>
      </div>

      <svg
        className="studio-loader-skirt"
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 0H100V2.5C72 9.5 28 9.5 0 2.5Z" fill="#EFF1F6" />
      </svg>
    </div>
  );
}

export default StudioTransitionLoader;
