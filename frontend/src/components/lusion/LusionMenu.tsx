import { useEffect, useState } from "react";
import { LusionPillButton } from "./LusionUI";

export interface LusionMenuRecent {
  id: string;
  title: string;
  price: string;
  image?: string;
}

const STAGES = [
  { index: "01", label: "STUDIO", target: "lusion-hero" },
  { index: "02", label: "CREATE", target: "lusion-studio" },
  { index: "03", label: "ARCHIVE", target: "lusion-archive" },
] as const;

/**
 * Flagship full-screen Lusion menu: obsidian overlay, giant kinetic stage
 * links with hover-dimming, and a live preview panel that follows the
 * hovered stage. Navigation/theme/draft handlers stay in App.
 */
export function LusionMenu({
  onClose,
  uiVersion,
  onSetTheme,
  onNavigate,
  portfolioValue,
  draftsCount,
  recent,
  onOpenRecent,
}: {
  onClose: () => void;
  uiVersion: "frost" | "lusion";
  onSetTheme: (next: "frost" | "lusion") => void;
  onNavigate: (sectionId: string) => void;
  portfolioValue: string;
  draftsCount: number;
  recent: LusionMenuRecent[];
  onOpenRecent: (id: string) => void;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const previewIndex = hoveredIndex ?? 0;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div className="lusion-menu" role="dialog" aria-label="Menu">
      <div className="lusion-menu-glow" aria-hidden="true" />

      <div className="lusion-menu-topbar">
        <span className="lusion-menu-brand">PIXLIST // ATELIER</span>
        <div className="lusion-menu-topbar-actions">
          <div className="lusion-menu-theme" role="group" aria-label="Theme">
            <button
              type="button"
              className={uiVersion === "lusion" ? "is-active" : ""}
              aria-pressed={uiVersion === "lusion"}
              onClick={() => onSetTheme("lusion")}
            >
              Lusion
            </button>
            <button
              type="button"
              className={uiVersion === "frost" ? "is-active" : ""}
              aria-pressed={uiVersion === "frost"}
              onClick={() => onSetTheme("frost")}
            >
              Frost
            </button>
          </div>
          <LusionPillButton variant="light" onClick={onClose}>
            Close ✕
          </LusionPillButton>
        </div>
      </div>

      <div className="lusion-menu-main">
        <nav
          className="lusion-menu-links"
          aria-label="Stages"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {STAGES.map((stage, i) => (
            <button
              key={stage.target}
              type="button"
              className={`lusion-menu-navlink${
                hoveredIndex !== null && hoveredIndex !== i ? " is-dim" : ""
              }${hoveredIndex === i ? " is-hovered" : ""}`}
              onMouseEnter={() => setHoveredIndex(i)}
              onFocus={() => setHoveredIndex(i)}
              onClick={() => onNavigate(stage.target)}
            >
              <span className="lusion-menu-idx">{stage.index}</span>
              <span>/ {stage.label}</span>
              <span className="lusion-menu-arrow" aria-hidden="true">
                →
              </span>
            </button>
          ))}
        </nav>

        <aside className="lusion-menu-preview" aria-live="polite">
          {previewIndex === 0 && (
            <>
              <div>
                <span className="lusion-menu-preview-label">
                  WORKSPACE PULSE
                </span>
                <div className="lusion-menu-preview-value">
                  {portfolioValue}
                </div>
                <p className="lusion-menu-preview-sub">
                  Estimated resale range across {draftsCount}{" "}
                  {draftsCount === 1 ? "active draft" : "active drafts"}
                </p>
              </div>
              <span className="lusion-menu-status-pill">
                <span className="lusion-pulse-dot" aria-hidden="true" />
                OLX &amp; FB Extension Ready
              </span>
            </>
          )}

          {previewIndex === 1 && (
            <>
              <div>
                <span className="lusion-menu-preview-label">CREATE STUDIO</span>
                <p className="lusion-menu-preview-flow">
                  Photo <span aria-hidden="true">→</span> Gemini Vision{" "}
                  <span aria-hidden="true">→</span> Live Marketplace Autofill
                </p>
                <p className="lusion-menu-preview-sub">
                  Drop up to five photos — Pixlist drafts the title,
                  description and price range, then fills OLX or Facebook
                  for your review.
                </p>
              </div>
              <LusionPillButton
                variant="cobalt"
                onClick={() => onNavigate("lusion-studio")}
              >
                Jump to Dropzone →
              </LusionPillButton>
            </>
          )}

          {previewIndex === 2 && (
            <>
              <div>
                <span className="lusion-menu-preview-label">
                  RECENTLY SAVED
                </span>
                {recent.length === 0 ? (
                  <p className="lusion-menu-preview-sub">
                    No saved drafts yet — your first listing will live here.
                  </p>
                ) : (
                  <div className="lusion-menu-thumbs">
                    {recent.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="lusion-menu-thumb"
                        onClick={() => onOpenRecent(item.id)}
                      >
                        {item.image ? (
                          <img src={item.image} alt="" />
                        ) : (
                          <span className="lusion-menu-thumb-empty" />
                        )}
                        <span className="lusion-menu-thumb-text">
                          <span className="lusion-menu-thumb-title">
                            {item.title}
                          </span>
                          <span className="lusion-menu-thumb-price">
                            {item.price}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="lusion-menu-preview-sub">
                {draftsCount} {draftsCount === 1 ? "draft" : "drafts"} in the
                archive
              </span>
            </>
          )}
        </aside>
      </div>

      <div className="lusion-menu-footer">
        <span>ESC TO CLOSE</span>
        <span>CLICK A STAGE TO GLIDE</span>
      </div>
    </div>
  );
}
