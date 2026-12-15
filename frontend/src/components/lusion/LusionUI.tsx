import React, { useEffect, useRef, useState } from "react";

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
      <span className="lusion-pill-dot" aria-hidden="true" />
      <span>{children}</span>
      <span className="lusion-pill-arrow" aria-hidden="true">
        →
      </span>
    </button>
  );
}

export function LusionTiltSurface({
  children,
  className = "",
  onClick,
  maxTilt = 4,
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  maxTilt?: number;
  /** Flat steady surface: no mouse tilt, sheen or lift (form cards). */
  disabled?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    targetRx: 0,
    targetRy: 0,
    currentRx: 0,
    currentRy: 0,
    rafId: 0,
    active: false,
  });

  const animate = () => {
    const st = stateRef.current;
    st.currentRx += (st.targetRx - st.currentRx) * 0.14;
    st.currentRy += (st.targetRy - st.currentRy) * 0.14;

    if (cardRef.current) {
      const lift = st.active ? -4 : 0;
      cardRef.current.style.transform = `perspective(1100px) translate3d(0, ${lift}px, 0) rotateX(${st.currentRx.toFixed(2)}deg) rotateY(${st.currentRy.toFixed(2)}deg)`;
    }

    const done =
      !st.active &&
      Math.abs(st.currentRx) < 0.02 &&
      Math.abs(st.currentRy) < 0.02;

    if (done) {
      if (cardRef.current) {
        cardRef.current.style.transform =
          "perspective(1100px) translate3d(0, 0, 0) rotateX(0deg) rotateY(0deg)";
      }
      st.rafId = 0;
      return;
    }

    st.rafId = requestAnimationFrame(animate);
  };

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;

    // Rock-solid while typing: if focus is in a form field inside this
    // card, hold tilt at zero (resumes automatically on the next move
    // after focus leaves the field).
    const focusedEl = document.activeElement;
    const isTyping =
      focusedEl instanceof HTMLElement &&
      el.contains(focusedEl) &&
      /INPUT|TEXTAREA|SELECT/.test(focusedEl.tagName);
    if (isTyping) {
      const st = stateRef.current;
      st.active = false;
      st.targetRx = 0;
      st.targetRy = 0;
      if (sheenRef.current) sheenRef.current.style.opacity = "0";
      if (!st.rafId) st.rafId = requestAnimationFrame(animate);
      return;
    }

    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;

    const st = stateRef.current;
    st.active = true;
    st.targetRx = (0.5 - py) * (maxTilt * 2);
    st.targetRy = (px - 0.5) * (maxTilt * 2);

    if (sheenRef.current) {
      sheenRef.current.style.opacity = "1";
      sheenRef.current.style.background = `radial-gradient(460px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(26, 56, 250, 0.08), rgba(255, 255, 255, 0.45) 35%, transparent 72%)`;
    }

    if (!st.rafId) {
      st.rafId = requestAnimationFrame(animate);
    }
  };

  const onLeave = () => {
    const st = stateRef.current;
    st.active = false;
    st.targetRx = 0;
    st.targetRy = 0;
    if (sheenRef.current) {
      sheenRef.current.style.opacity = "0";
    }
    if (!st.rafId) {
      st.rafId = requestAnimationFrame(animate);
    }
  };

  useEffect(() => {
    return () => {
      if (stateRef.current.rafId) {
        cancelAnimationFrame(stateRef.current.rafId);
      }
    };
  }, []);

  if (disabled) {
    return (
      <div onClick={onClick} className={`group lusion-tilt-surface ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      style={{ willChange: "transform" }}
      className={`group lusion-tilt-surface ${className}`}
    >
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="lusion-tilt-sheen"
      />
      <div className="relative z-10 h-full">{children}</div>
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
