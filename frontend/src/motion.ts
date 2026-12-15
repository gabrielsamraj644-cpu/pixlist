/**
 * Central motion tokens — the ONE place to tune timings/easing.
 * CSS animations in scale.css/workbench.css mirror these values
 * (--ease-out-expo / --ease-spring vars + matching durations).
 */

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;
export const EASE_SPRING = [0.3, 1.25, 0.4, 1] as const;

export const MOTION = {
  /** Card/section entrances: rise + fade, staggered in reading order. */
  entrance: 450,
  stagger: 60,
  /** History cards: enter stagger + delete collapse. */
  historyStagger: 70,
  historyExit: 300,
  /** Hover lift / press states. */
  hover: 250,
  press: 200,
  /** Sidebar active-indicator glide. */
  navIndicator: 300,
  /** Number count-ups (scores, prices, draft counts) + health bar fill. */
  countUp: 700,
  /** Photo scan-line sweep on generation. */
  scanSweep: 900,
  /** Price-tag stamp. */
  priceStamp: 500,
  /** Page-change branded transition (swap the view at routeSwap, fade
   *  out from routeLeave, unmount at routeTotal once fully faded). */
  route: 350,
  routeSwap: 150,
  routeLeave: 210,
  routeTotal: 480,
  /** Alabaster viewfinder loader (boot + theme switch): sheet leaves at
   *  themeLoaderLeave, unmounts at themeLoaderTotal (750ms curved wipe).
   *  Reduced motion keeps reading time but drops the slide. Mirrored by
   *  the constants in StudioTransitionLoader.tsx — keep in sync. */
  themeLoaderCommit: 400,
  themeLoaderLeave: 2050,
  themeLoaderTotal: 2850,
  themeLoaderLeaveReduced: 1200,
  themeLoaderTotalReduced: 1900,
  /** Overview hero ambient loop (the only infinite animation). */
  heroLoop: 6000,
} as const;

/** Framer Motion transition presets built from the tokens above. */
export const fadeRise = {
  duration: MOTION.entrance / 1000,
  ease: EASE_OUT_EXPO,
};

export const pressSpring = {
  duration: MOTION.hover / 1000,
  ease: EASE_SPRING,
};
