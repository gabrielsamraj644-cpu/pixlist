import { useEffect, useRef, type ReactNode } from "react";
import { KineticDecodeText } from "./spatial/SpatialPrimitives";

/**
 * Compact icy banner for Create listing / History.
 * Pure CSS/SVG faceted polyhedra (no canvas/WebGL on these pages) echoing
 * the Overview hero's soft ice shards: slate-blue facets, cropped at the
 * banner edge, over a tiny star field. Crystal motion pauses when the
 * banner is off-screen and is static under reduced-motion (global
 * reduced-motion rule collapses durations).
 */
const POLYHEDRON = (
  <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
    <g stroke="rgba(220,240,255,0.18)" strokeWidth="1" strokeLinejoin="round">
      <polygon points="102,98 100,8 168,42" fill="#93b8e2" opacity=".8" />
      <polygon points="102,98 168,42 192,108" fill="#5f83ad" opacity=".85" />
      <polygon points="102,98 192,108 150,178" fill="#4a6b94" opacity=".9" />
      <polygon points="102,98 150,178 66,190" fill="#3d5c82" opacity=".9" />
      <polygon points="102,98 66,190 14,132" fill="#567ca8" opacity=".85" />
      <polygon points="102,98 14,132 10,54" fill="#6f97c4" opacity=".8" />
      <polygon points="102,98 10,54 100,8" fill="#84a9d4" opacity=".8" />
      <polygon points="100,8 130,36 104,44 76,30" fill="rgba(255,255,255,0.35)" />
    </g>
  </svg>
);

export default function CrystalBanner({
  title,
  subtitle,
  children,
  kinetic = false,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
  kinetic?: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);

  // Pause crystal/star animations while the banner is off-screen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          el.classList.toggle("is-paused", !entry.isIntersecting);
        });
      },
      { threshold: 0.02 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} className="page-banner" aria-label={title}>
      <div className="page-banner-crystals" aria-hidden="true">
        <div className="crystal crystal-1">{POLYHEDRON}</div>
        <div className="crystal crystal-2">{POLYHEDRON}</div>
        <div className="crystal crystal-3">{POLYHEDRON}</div>
      </div>
      <div className="page-banner-copy">
        <h1>
          {kinetic ? (
            <KineticDecodeText
              text={title}
              className="text-3xl font-semibold tracking-tight text-white"
            />
          ) : (
            title
          )}
        </h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="page-banner-right">{children}</div>}
    </section>
  );
}
