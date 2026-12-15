import type { CSSProperties } from "react";

type LogoVariant = "dark" | "light" | "auto";

/**
 * Unified Pixlist mark — "Viewfinder P": architectural corner brackets around a
 * geometric P with an Electric Cobalt aperture dot. One component for every
 * surface (Lusion header, Frost sidebar, loaders, favicon source).
 *
 * variant "dark"  = obsidian strokes (light surfaces)
 * variant "light" = white strokes (obsidian surfaces)
 * variant "auto"  = currentColor (follows the surrounding surface)
 *
 * festive (default true) perches a crimson Santa cap on the top-left
 * viewfinder corner over the holidays; pass festive={false} to remove it.
 */
export function PixlistLogo({
  size = 28,
  variant = "dark",
  showWordmark = true,
  festive = true,
  className = "",
}: {
  size?: number;
  variant?: LogoVariant;
  showWordmark?: boolean;
  festive?: boolean;
  className?: string;
}) {
  const cuffStroke =
    variant === "light"
      ? "rgba(255,255,255,0.22)"
      : variant === "dark"
        ? "rgba(17,17,20,0.22)"
        : "rgba(127,127,127,0.35)";
  const style: CSSProperties | undefined =
    variant === "dark"
      ? { color: "#111114" }
      : variant === "light"
        ? { color: "#FFFFFF" }
        : undefined;

  return (
    <span
      className={`pixlist-logo ${className}`}
      style={style}
      role={showWordmark ? undefined : "img"}
      aria-label={showWordmark ? undefined : "Pixlist"}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pixlist-logo-mark"
      >
        {/* Architectural viewfinder corners */}
        <path
          d="M4 10V6C4 4.89543 4.89543 4 6 4H10"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        <path
          d="M22 4H26C27.1046 4 28 4.89543 28 6V10"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        <path
          d="M28 22V26C28 27.1046 27.1046 28 26 28H22"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        <path
          d="M10 28H6C4.89543 28 4 27.1046 4 26V22"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        {/* Geometric P stem + Electric Cobalt studio aperture dot */}
        <path
          d="M11.5 22.5V9.5H17.2C19.6 9.5 21.2 11 21.2 13.3C21.2 15.6 19.6 17.1 17.2 17.1H11.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <rect x="18.2" y="19.2" width="3.8" height="3.8" rx="1" fill="#1A38FA" />

        {/* Larger festive Santa cap perched boldly on the top-left corner */}
        {festive && (
          <g transform="translate(-7.5, -10.5) rotate(-22 12 12) scale(1.42)">
            {/* Crimson cap cone with natural droop */}
            <path
              d="M2.5 11 C4 2.5, 10.8 -0.2, 16 2.8 C18 4, 19.2 5.3, 19.6 6.6 C17.5 5.6, 15.2 5.9, 15 7.6 C14.9 8.8, 15.4 10, 15.8 11 Z"
              fill="#E11D48"
            />
            {/* Soft highlight & fold shadow for 3D depth */}
            <path
              d="M5.5 7.5 C7 3.8, 10.5 2, 13.6 2.8"
              stroke="#FB7185"
              strokeWidth="0.9"
              strokeLinecap="round"
              opacity="0.65"
            />
            <path
              d="M12.2 2.4 C14.6 3.5, 16 5.2, 15 7.6"
              stroke="#9F1239"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.55"
            />
            {/* Plush white brim cuff */}
            <rect
              x="1.2"
              y="9.6"
              width="15.8"
              height="4.2"
              rx="2.1"
              fill="#FFFFFF"
              stroke={cuffStroke}
              strokeWidth="0.95"
            />
            {/* Larger white pom-pom */}
            <circle
              cx="20.1"
              cy="7.1"
              r="2.6"
              fill="#FFFFFF"
              stroke={cuffStroke}
              strokeWidth="0.95"
            />
          </g>
        )}
      </svg>
      {showWordmark && <span className="pixlist-logo-word">PIXLIST</span>}
    </span>
  );
}

export default PixlistLogo;
