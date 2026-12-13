import React, { useEffect, useState, useCallback } from "react";

const LOKI_FONTS = [
  { family: "inherit", style: "normal", weight: 500, scale: 1 },
  { family: "'Instrument Serif', serif", style: "italic", weight: 400, scale: 1.08 },
  { family: "'Cinzel', serif", style: "normal", weight: 600, scale: 0.96 },
  { family: "'Space Mono', monospace", style: "normal", weight: 700, scale: 0.92 },
  { family: "'UnifrakturMaguntia', cursive", style: "normal", weight: 400, scale: 1.06 },
  { family: "'Syne', sans-serif", style: "normal", weight: 700, scale: 0.95 },
  { family: "'Playfair Display', serif", style: "italic", weight: 600, scale: 1.03 },
];

/**
 * Loki-style headline: the letters themselves never change — individual
 * characters morph across contrasting typefaces (serif/italic/blackletter/
 * mono) with subtle scale pulses. Ambient tick morphs a couple of letters;
 * hover bursts faster. Reduced-motion users get clean static type.
 */
export function LokiHeadline({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const chars = text.split("");
  const [fontIndices, setFontIndices] = useState<number[]>(() =>
    chars.map(() => 0)
  );
  const [hovered, setHovered] = useState(false);
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const morphRandomChars = useCallback(
    (count: number) => {
      setFontIndices((prev) => {
        const next = [...prev];
        for (let k = 0; k < count; k++) {
          const idx = Math.floor(Math.random() * chars.length);
          if (chars[idx] === " ") continue;
          // 55% chance to pick a dramatic typeface, 45% chance to snap back to clean default
          if (Math.random() < 0.55) {
            next[idx] = 1 + Math.floor(Math.random() * (LOKI_FONTS.length - 1));
          } else {
            next[idx] = 0;
          }
        }
        return next;
      });
    },
    // chars is derived from the (static) text prop each render; length is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chars.length]
  );

  // Subtle ambient Loki-style tick (faster burst when hovered)
  useEffect(() => {
    if (reduced) return;
    const interval = setInterval(
      () => {
        morphRandomChars(hovered ? 5 : 2);
      },
      hovered ? 140 : 420
    );
    return () => clearInterval(interval);
  }, [hovered, morphRandomChars, reduced]);

  const handleMouseLeave = () => {
    setHovered(false);
    // Gradually settle characters back to clean typography
    setTimeout(() => setFontIndices(chars.map(() => 0)), 350);
  };

  // Split by words so words never break awkwardly mid-word across lines
  let globalIndex = 0;
  const words = text.split(" ");

  return (
    <h1
      onMouseEnter={() => {
        setHovered(true);
        morphRandomChars(8);
      }}
      onMouseLeave={handleMouseLeave}
      className={`select-none ${className}`}
    >
      {words.map((word, wIdx) => {
        const wordChars = word.split("");
        const renderedWord = (
          <span key={wIdx} className="inline-block whitespace-nowrap">
            {wordChars.map((ch, cIdx) => {
              const idx = globalIndex++;
              const f = LOKI_FONTS[fontIndices[idx] || 0];
              return (
                <span
                  key={cIdx}
                  onMouseEnter={() => {
                    setFontIndices((prev) => {
                      const next = [...prev];
                      next[idx] =
                        1 + Math.floor(Math.random() * (LOKI_FONTS.length - 1));
                      return next;
                    });
                  }}
                  style={{
                    fontFamily: f.family,
                    fontStyle: f.style,
                    fontWeight: f.weight,
                    transform: `scale(${f.scale})`,
                  }}
                  className="inline-block transition-transform duration-150 will-change-transform"
                >
                  {ch}
                </span>
              );
            })}
          </span>
        );
        globalIndex++; // account for space
        return (
          <React.Fragment key={wIdx}>
            {renderedWord}
            {wIdx < words.length - 1 ? " " : ""}
          </React.Fragment>
        );
      })}
    </h1>
  );
}
