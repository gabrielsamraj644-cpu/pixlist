import { useEffect, useState } from "react";

const FONTS = [
  "'Playfair Display', Georgia, serif",
  "'Space Grotesk', sans-serif",
  "'JetBrains Mono', monospace",
  "'Instrument Serif', Georgia, serif",
];

/**
 * Kinetic headline: per-character font morphing while the hero is on
 * screen. Character spans lock `inline-block align-baseline` with a fixed
 * leading so font swaps never shift line metrics; morphing pauses as soon
 * as the user scrolls past the hero (scrollY >= 80), ending scroll glitch.
 */
export function LokiHeadline({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const [fontMap, setFontMap] = useState<number[]>(() =>
    text.split("").map((_, i) => i % FONTS.length)
  );
  const [isHeroVisible, setIsHeroVisible] = useState(true);

  useEffect(() => {
    const onScroll = () => {
      setIsHeroVisible(window.scrollY < 80);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isHeroVisible) return;

    const timer = window.setInterval(() => {
      setFontMap((prev) =>
        prev.map((idx, i) =>
          Math.random() < 0.16 ? (idx + 1 + (i % 2)) % FONTS.length : idx
        )
      );
    }, 900);

    return () => window.clearInterval(timer);
  }, [isHeroVisible]);

  return (
    <h1
      className={`text-[clamp(2.4rem,5.4vw,4.8rem)] font-semibold tracking-[-0.03em] leading-[1.08] text-[#111114] select-none ${className}`}
    >
      {text.split(" ").map((word, wIdx) => (
        <span key={wIdx} className="inline-block whitespace-nowrap mr-[0.26em]">
          {word.split("").map((char, cIdx) => {
            const globalIdx = wIdx * 12 + cIdx;
            const fontFamily = FONTS[fontMap[globalIdx % fontMap.length] ?? 0];
            return (
              <span
                key={cIdx}
                style={{ fontFamily }}
                className="inline-block align-baseline leading-[1.08] transition-transform duration-300"
              >
                {char}
              </span>
            );
          })}
        </span>
      ))}
      <span className="sr-only">{text}</span>
    </h1>
  );
}
