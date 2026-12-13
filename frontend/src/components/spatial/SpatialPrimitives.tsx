import React, { useRef, useState } from "react";

export function SpatialGlassCard({
  children,
  className = "",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 50, y: 50, active: false });
  const [tilt, setTilt] = useState("perspective(1000px) rotateX(0deg) rotateY(0deg)");

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const rx = ((y - r.height / 2) / (r.height / 2)) * -3.5;
    const ry = ((x - r.width / 2) / (r.width / 2)) * 3.5;
    setPos({ x: (x / r.width) * 100, y: (y / r.height) * 100, active: true });
    setTilt(`perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`);
  };

  const onLeave = () => {
    setPos((p) => ({ ...p, active: false }));
    setTilt("perspective(1000px) rotateX(0deg) rotateY(0deg)");
  };

  return (
    <div
      ref={ref}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{
        transform: tilt,
        transition: "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={`group relative rounded-2xl bg-[#0B0D14]/65 backdrop-blur-2xl border border-white/[0.1] shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden spatial-glass-card ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${pos.x}% ${pos.y}%, rgba(56, 189, 248, 0.16), rgba(99, 102, 241, 0.08) 45%, transparent 75%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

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

export function SpatialPillButton({
  children,
  onClick,
  variant = "luminous",
  type = "button",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "luminous" | "glass";
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const styles =
    variant === "luminous"
      ? "bg-linear-to-r from-[#38BDF8] to-[#6366F1] text-[#06070B] font-semibold shadow-[0_0_25px_rgba(56,189,248,0.3)] hover:shadow-[0_0_35px_rgba(56,189,248,0.5)] spatial-pill-luminous"
      : "bg-white/[0.06] text-white border border-white/[0.12] hover:bg-white/[0.12] hover:border-[#38BDF8]/50 spatial-pill-glass";

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`group inline-flex items-center justify-center gap-2.5 rounded-full px-5 py-2.5 text-sm tracking-tight transition-all duration-300 cursor-pointer active:scale-95 disabled:opacity-50 ${styles} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current transition-transform duration-300 group-hover:scale-150" />
      {children}
    </button>
  );
}
