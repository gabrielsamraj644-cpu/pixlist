import React, { useRef, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-";

export function KineticDecodeText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(text);
  const frameRef = useRef<number | null>(null);

  const triggerDecode = () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    let iteration = 0;
    const step = () => {
      setDisplay(
        text
          .split("")
          .map((char, idx) => {
            if (char === " ") return " ";
            if (idx < iteration) return text[idx];
            return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          })
          .join("")
      );
      iteration += 0.6;
      if (iteration <= text.length) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        setDisplay(text);
      }
    };
    frameRef.current = requestAnimationFrame(step);
  };

  return (
    <span onMouseEnter={triggerDecode} className={className}>
      {display}
    </span>
  );
}

export function LusionPillButton({
  children,
  onClick,
  variant = "dark",
  type = "button",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "dark" | "cobalt" | "light";
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const styles =
    variant === "cobalt"
      ? "lusion-pill-cobalt"
      : variant === "dark"
      ? "lusion-pill-dark"
      : "lusion-pill-light";

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group inline-flex items-center justify-center gap-2.5 rounded-full px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.08em] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer active:scale-95 disabled:opacity-40 ${styles} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current transition-transform duration-300 group-hover:scale-150" />
      <span>{children}</span>
    </button>
  );
}

export function LusionTiltSurface({
  children,
  className = "",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState("perspective(1000px) rotateX(0deg) rotateY(0deg)");

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rx = ((e.clientY - r.top - r.height / 2) / (r.height / 2)) * -3.2;
    const ry = ((e.clientX - r.left - r.width / 2) / (r.width / 2)) * 3.2;
    setTilt(`perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`);
  };

  return (
    <div
      ref={ref}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={() => setTilt("perspective(1000px) rotateX(0deg) rotateY(0deg)")}
      style={{
        transform: tilt,
        transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={`lusion-tilt-surface ${className}`}
    >
      {children}
    </div>
  );
}

export function LusionCrosshairRail({
  label = "SCROLL OR SWIPE TO EXPLORE",
  onClick,
}: {
  label?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={onClick ? { cursor: "pointer" } : undefined}
      className="w-full px-6 sm:px-10 py-4 flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-[#111114]/60 select-none"
    >
      <span>+</span>
      <span className="hidden sm:inline">+</span>
      <span className="text-[#111114]/80">{label}</span>
      <span className="hidden sm:inline">+</span>
      <span>+</span>
    </div>
  );
}
