import {
  ArrowRight,
  ArrowUpRight,
  Cpu,
  Image as ImageIcon,
  Package,
  RefreshCw,
  Server,
  Sparkles,
  Timer,
  Trash2,
  Upload,
} from "lucide-react";
import { lazy, Suspense, useRef, type ReactNode } from "react";
import { BASE_URL } from "../api";
import { useCountUp } from "../useCountUp";
import { PixlistLogo } from "./PixlistLogo";
import {
  LusionCrosshairRail,
  LusionPillButton,
  LusionTiltSurface,
} from "./lusion/LusionUI";
import { LokiHeadline } from "./lusion/LokiHeadline";
import { evaluateListingHealth } from "../healthCheck";
import { formatPrice, parsePriceNumbers } from "../price";
import type { ConfigResponse, SessionListing } from "../types";

// Frost-only 3D hero: loaded (with three.js) only while Frost is active.
const HeroScene = lazy(() => import("./HeroScene"));

interface DashboardProps {
  config: ConfigResponse | null;
  configLoading: boolean;
  configError: string | null;
  backendOnline: boolean | null;
  history: SessionListing[];
  exportTimings?: number[];
  onStartListing: () => void;
  onOpenListing: (item: SessionListing) => void;
  onDeleteListing?: (id: string) => void;
  onViewHistory: () => void;
  onRetryConfig: () => void;
  uiVersion?: "frost" | "lusion";
  onQuickDropFile?: (file: File) => void;
  /** Lusion only: the Create Studio stage, rendered between hero and
   * archive so all three stages live in one permanent scroll stack. */
  studioSlot?: ReactNode;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function timeLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(timestamp: number): string {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 1000),
  );
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return timeLabel(timestamp);
}

export function Dashboard({
  config,
  configLoading,
  configError,
  backendOnline,
  history,
  exportTimings,
  onStartListing,
  onOpenListing,
  onDeleteListing,
  onViewHistory,
  onRetryConfig,
  uiVersion = "frost",
  onQuickDropFile,
  studioSlot,
}: DashboardProps) {
  const backendValue =
    backendOnline === null
      ? "Checking"
      : backendOnline
        ? "Online"
        : "Offline";

  const backendTone =
    backendOnline === true
      ? "is-online"
      : backendOnline === false
        ? "is-offline"
        : "";

  const geminiValue = config
    ? config.geminiConfigured
      ? "Ready"
      : "Needs key"
    : configLoading
      ? "Checking"
      : "Unknown";

  const geminiTone = config?.geminiConfigured
    ? "is-online"
    : config
      ? "is-warn"
      : "";

  const exportAvgSeconds = exportTimings?.length
    ? Math.round(
        exportTimings.reduce((sum, value) => sum + value, 0) /
          exportTimings.length,
      )
    : null;
  const exportAvgLabel =
    exportAvgSeconds === null
      ? "—"
      : exportAvgSeconds < 60
        ? `${exportAvgSeconds}s`
        : `${Math.floor(exportAvgSeconds / 60)}m ${String(
            exportAvgSeconds % 60,
          ).padStart(2, "0")}s`;

  const animatedHistoryCount = useCountUp(history.length);
  const archiveTrackRef = useRef<HTMLDivElement | null>(null);
  // Pointer drag-to-scroll on the archive track (clicks after a real drag
  // are swallowed so tiles don't open mid-swipe).
  const archiveDragRef = useRef({
    down: false,
    startX: 0,
    startScroll: 0,
    moved: 0,
  });
  const pricedDrafts = history
    .map((item) => parsePriceNumbers(item.listing.suggestedPrice))
    .filter((numbers) => numbers.length > 0);
  const combinedValue = pricedDrafts.length
    ? `₹${Math.round(
        pricedDrafts.reduce((sum, ns) => sum + Math.min(...ns), 0),
      ).toLocaleString("en-IN")} – ₹${Math.round(
        pricedDrafts.reduce((sum, ns) => sum + Math.max(...ns), 0),
      ).toLocaleString("en-IN")}`
    : "—";
  const avgScore = history.length
    ? Math.round(
        history.reduce(
          (sum, item) =>
            sum + evaluateListingHealth(item.listing, item.details).score,
          0,
        ) / history.length,
      )
    : 92;
  const maxMb = config?.maxUploadSizeMb ?? 10;
  const formats = (
    config?.allowedExtensions?.length
      ? config.allowedExtensions
      : [".jpg", ".jpeg", ".png"]
  )
    .map((extension) => extension.replace(/^\./, "").toUpperCase())
    .filter((extension, index, list) => list.indexOf(extension) === index)
    .join(" · ");

  return (
    <div className="dashboard-view">
      {uiVersion === "lusion" && (
        <>
          <section
            id="lusion-hero"
            className="lusion-hero"
            aria-label="Create a listing"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const file = event.dataTransfer.files?.[0];
              if (file && file.type.startsWith("image/")) {
                onQuickDropFile?.(file);
              } else {
                onStartListing();
              }
            }}
          >
            <div className="lusion-hero-veil" aria-hidden="true" />
            <div className="lusion-hero-center">
              <span className="lusion-hero-eyebrow">
                AI RESALE ATELIER · OLX &amp; FB AUTOFILL
              </span>
              <LokiHeadline
                text="We turn product photos into live marketplace listings."
                className="lusion-hero-headline"
              />
              <div className="lusion-hero-capsule">
                <LusionPillButton variant="cobalt" onClick={onStartListing}>
                  Start studio
                </LusionPillButton>
                <span className="lusion-hero-divider" aria-hidden="true" />
                <span className="lusion-hero-value">
                  <span className="lusion-hero-value-label">EST. VALUE</span>
                  <strong>{combinedValue}</strong>
                </span>
                <span className="lusion-hero-divider" aria-hidden="true" />
                <span className="lusion-hero-status">
                  <span className="lusion-pulse-dot" aria-hidden="true" />
                  Extension Ready
                </span>
              </div>
            </div>
            <LusionCrosshairRail
              label="SCROLL TO ENTER STUDIO"
              onClick={onStartListing}
            />
          </section>

          {studioSlot}

          <section
            id="lusion-archive"
            className="lusion-archive"
            aria-label="Saved listings"
          >
            <div className="lusion-archive-head">
              <div>
                <span className="lusion-archive-index">03 / ARCHIVE</span>
                <h2 className="lusion-archive-title">Saved listings.</h2>
              </div>
              <span className="lusion-archive-count">
                {history.length} {history.length === 1 ? "draft" : "drafts"}
              </span>
              <div className="lusion-archive-controls">
                <button
                  type="button"
                  aria-label="Scroll listings back"
                  onClick={() =>
                    archiveTrackRef.current?.scrollBy({
                      left: -440,
                      behavior: "smooth",
                    })
                  }
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="Scroll listings forward"
                  onClick={() =>
                    archiveTrackRef.current?.scrollBy({
                      left: 440,
                      behavior: "smooth",
                    })
                  }
                >
                  →
                </button>
              </div>
            </div>
            {history.length === 0 ? (
              <p className="spatial-empty">
                No drafts yet — drop a photo above to create your first
                listing.
              </p>
            ) : (
              <div
                className="lusion-archive-track"
                ref={archiveTrackRef}
                data-native-scroll="true"
                onPointerDown={(event) => {
                  const track = archiveTrackRef.current;
                  if (!track) return;
                  archiveDragRef.current = {
                    down: true,
                    startX: event.clientX,
                    startScroll: track.scrollLeft,
                    moved: 0,
                  };
                }}
                onPointerMove={(event) => {
                  const drag = archiveDragRef.current;
                  const track = archiveTrackRef.current;
                  if (!drag.down || !track) return;
                  const dx = event.clientX - drag.startX;
                  drag.moved = Math.max(drag.moved, Math.abs(dx));
                  track.scrollLeft = drag.startScroll - dx;
                }}
                onPointerUp={() => {
                  archiveDragRef.current.down = false;
                }}
                onPointerLeave={() => {
                  archiveDragRef.current.down = false;
                }}
                onClickCapture={(event) => {
                  if (archiveDragRef.current.moved > 6) {
                    event.preventDefault();
                    event.stopPropagation();
                    archiveDragRef.current.moved = 0;
                  }
                }}
              >
                {history.map((item, index) => {
                  const itemScore = evaluateListingHealth(
                    item.listing,
                    item.details,
                  ).score;
                  return (
                    <LusionTiltSurface
                      key={item.id}
                      className="lusion-archive-tile"
                      maxTilt={4.5}
                      disabled
                      onClick={() => onOpenListing(item)}
                    >
                      <div className="lusion-tile-meta">
                        <span className="lusion-tile-index">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        {item.listing.category && (
                          <span className="lusion-tile-category">
                            {item.listing.category}
                          </span>
                        )}
                        <span className="recent-score-pill">
                          {itemScore}% ready
                        </span>
                      </div>
                      <div className="lusion-tile-media">
                        {item.imageSrcs[0] ? (
                          <img src={item.imageSrcs[0]} alt="" draggable={false} />
                        ) : (
                          <div className="lusion-tile-media-empty" />
                        )}
                      </div>
                      <div className="lusion-tile-foot">
                        <div className="lusion-tile-info">
                          <div className="lusion-tile-title">
                            <span className="lusion-tile-arrow" aria-hidden="true">
                              →
                            </span>
                            {item.listing.productName || "Untitled product"}
                          </div>
                          <div className="lusion-tile-price">
                            {formatPrice(item.listing.suggestedPrice) ||
                              "No price"}
                          </div>
                        </div>
                        <div className="lusion-tile-actions">
                          <LusionPillButton
                            variant="dark"
                            onClick={() => onOpenListing(item)}
                          >
                            Open
                          </LusionPillButton>
                          {onDeleteListing && (
                            <button
                              type="button"
                              className="lusion-tile-delete"
                              aria-label="Delete listing"
                              title="Delete listing"
                              onClick={(event) => {
                                event.stopPropagation();
                                onDeleteListing(item.id);
                              }}
                            >
                              <Trash2 size={15} strokeWidth={2} aria-hidden />
                            </button>
                          )}
                        </div>
                      </div>
                    </LusionTiltSurface>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {uiVersion === "lusion" && (
        <>
          <section className="kpi-strip" aria-label="Workspace summary">
            <div className="kpi-card">
              <span className="kpi-label">Portfolio value</span>
              <span className="kpi-value">{combinedValue}</span>
              <span className="kpi-sub">Estimated resale range</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Avg. listing score</span>
              <span className="kpi-value">{avgScore}/100</span>
              <span className="kpi-bar" aria-hidden="true">
                <span style={{ transform: `scaleX(${avgScore / 100})` }} />
              </span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Active drafts</span>
              <span className="kpi-value">{history.length} listings</span>
              <span className="kpi-sub">Stored in this workspace</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Autofill targets</span>
              <span className="kpi-value">OLX &amp; Facebook</span>
              <span className="kpi-sub kpi-sub-status">
                <span className="summary-dot" aria-hidden="true" />
                Extension ready
              </span>
            </div>
          </section>

          <div
            className="quickdrop-bar"
            role="button"
            tabIndex={0}
            aria-label="Create a new listing: click or drop product photos"
            onClick={() => onStartListing()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onStartListing();
              }
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const file = event.dataTransfer.files?.[0];
              if (file && file.type.startsWith("image/")) {
                onQuickDropFile?.(file);
              } else {
                onStartListing();
              }
            }}
          >
            <span className="quickdrop-text">
              Drop product photos here or click to start a listing
            </span>
            <kbd className="quickdrop-key">⌘N</kbd>
          </div>
        </>
      )}

      <section className="hero hero-landing">
        {uiVersion === "frost" && (
          <Suspense
            fallback={
              <div className="hero-scene" aria-hidden="true">
                <div className="hero-scene-gradient" />
              </div>
            }
          >
            <HeroScene />
          </Suspense>
        )}
        <div className="hero-main">
          <div className="hero-eyebrow">
            <PixlistLogo size={18} variant="auto" showWordmark /> · Product studio
          </div>
          <h2
            className="hero-title"
            aria-label="Turn a product photo into a listing worth buying."
          >
            <span className="hero-line">
              <span className="hero-line-inner">Turn a product photo</span>
            </span>
            <span className="hero-line">
              <span className="hero-line-inner">into a listing</span>
            </span>
            <span className="hero-line">
              <span className="hero-line-inner">worth buying.</span>
            </span>
          </h2>
          <p className="hero-text">
            Upload one clear photo. Gemini drafts the title, description,
            features, tags and a price estimate. You refine the details and
            export a listing ready for any marketplace.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={onStartListing}
            >
              Create a listing
              <ArrowRight size={13} strokeWidth={2.2} aria-hidden />
            </button>
          </div>
        </div>

        <aside className="hero-aside" aria-hidden>
          <div className="hero-aside-top">
            <span className="hero-aside-kicker">A complete first draft</span>
            <span className="hero-aside-badge">Editable</span>
          </div>
          <div className="hero-aside-list">
            <div className="hero-aside-item">
              <span className="hero-aside-num">1</span>Title
            </div>
            <div className="hero-aside-item">
              <span className="hero-aside-num">2</span>Description
            </div>
            <div className="hero-aside-item">
              <span className="hero-aside-num">3</span>Features
            </div>
            <div className="hero-aside-item">
              <span className="hero-aside-num">4</span>Tags
            </div>
            <div className="hero-aside-item">
              <span className="hero-aside-num">5</span>Price estimate
            </div>
          </div>
          <div className="hero-aside-foot">
            <span className="hero-aside-foot-dot" />
            Refine every field before export
          </div>
        </aside>
      </section>

      {uiVersion === "frost" && (
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((copy) => (
              <span className="marquee-group" key={copy}>
                {["Upload", "Generate", "Refine", "Export", "Pixlist"].map(
                  (word, index) => (
                    <span className="marquee-item" key={word}>
                      <span className={index % 2 ? "marquee-outline" : ""}>
                        {word}
                      </span>
                      <span className="marquee-sep">✦</span>
                    </span>
                  ),
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      <section className="landing-steps" aria-label="How Pixlist works">
        <article className="landing-step" data-reveal="true">
          <span className="landing-step-num">01</span>
          <h3>Upload one photo</h3>
          <p>
            Drop up to five photos of your item. Pixlist detects what it is
            and opens the right detail fields for you.
          </p>
          <div className="landing-step-tags">
            <span>Multi-photo</span>
            <span>Auto-detect</span>
          </div>
        </article>
        <article className="landing-step" data-reveal="true">
          <span className="landing-step-num">02</span>
          <h3>AI writes the listing</h3>
          <p>
            Gemini vision drafts the title, descriptions, features, keywords
            and a price range — grounded in the photo plus what you confirm.
          </p>
          <div className="landing-step-tags">
            <span>Grounded</span>
            <span>No invented specs</span>
          </div>
        </article>
        <article className="landing-step" data-reveal="true">
          <span className="landing-step-num">03</span>
          <h3>Score, fix, autofill</h3>
          <p>
            The Health Check scores every field with one-click fixes, then
            send the draft straight into OLX or Facebook autofill and review
            before you submit.
          </p>
          <div className="landing-step-tags">
            <span>100-pt Health Check</span>
            <span>OLX + Facebook autofill</span>
          </div>
        </article>
      </section>

      <div
        className="overview-strip"
        aria-label="Workspace status"
        data-reveal="true"
      >
        <div className="overview-strip-item">
          <span
            className={`overview-dot ${backendTone}`}
            aria-hidden
          />
          <span className="overview-strip-label">Backend</span>
          <span className={`overview-strip-value ${backendTone}`}>
            {backendValue}
          </span>
        </div>
        <div className="overview-strip-item">
          <span
            className={`overview-dot ${geminiTone}`}
            aria-hidden
          />
          <span className="overview-strip-label">Gemini</span>
          <span className={`overview-strip-value ${geminiTone}`}>
            {geminiValue}
          </span>
        </div>
        <div className="overview-strip-item overview-strip-item-wide">
          <Upload size={12} strokeWidth={1.9} aria-hidden />
          <span className="overview-strip-label">Uploads</span>
          <span className="overview-strip-value">
            {maxMb} MB · {formats}
          </span>
        </div>
        <div className="overview-strip-item">
          <span className="overview-dot" aria-hidden />
          <span className="overview-strip-label">Session drafts</span>
          <span className="overview-strip-value">{animatedHistoryCount}</span>
        </div>
        <div className="overview-strip-item">
          <Timer size={12} strokeWidth={1.9} aria-hidden />
          <span className="overview-strip-label">Avg to export</span>
          <span className="overview-strip-value">{exportAvgLabel}</span>
        </div>
      </div>

      {config && !config.geminiConfigured && (
        <div className="alert alert-warning dashboard-alert" role="status">
          <Sparkles
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">
            <div className="alert-title">
              Gemini is not configured on this backend
            </div>
            <p>
              Add GEMINI_API_KEY to the backend .env file and restart FastAPI.
              Upload, preview and editing work now; generation needs the key.
            </p>
          </div>
        </div>
      )}

      {configError && (
        <div className="alert alert-warning dashboard-alert" role="status">
          <RefreshCw
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">
            <div className="alert-title">
              Could not read backend configuration
            </div>
            <p>{configError}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm alert-action"
              onClick={onRetryConfig}
            >
              <RefreshCw size={11} strokeWidth={2} />
              Retry
            </button>
          </div>
        </div>
      )}

      <div className="dash-grid">
        <section className="panel" aria-labelledby="recent-title" data-reveal="true">
          <div className="panel-head">
            <div className="panel-title" id="recent-title">
              <span className="panel-title-icon" aria-hidden>
                <Package size={14} strokeWidth={1.9} />
              </span>
              Recent listings
            </div>
            <div className="panel-head-side">
              <span className="chip">{animatedHistoryCount}</span>
              {history.length > 0 && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={onViewHistory}
                >
                  View all
                  <ArrowUpRight size={11} strokeWidth={2} aria-hidden />
                </button>
              )}
            </div>
          </div>

          {history.length === 0 ? (
            <div className="recent-empty">
              <ImageIcon size={18} strokeWidth={1.6} aria-hidden />
              <span>No drafts in this session</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onStartListing}
              >
                Create listing
              </button>
            </div>
          ) : (
            <div className="recent-list">
              {history.map((item) => {
                const itemScore = evaluateListingHealth(
                  item.listing,
                  item.details,
                ).score;
                return (
                <button
                  key={item.id}
                  type="button"
                  className="recent-row"
                  onClick={() => onOpenListing(item)}
                  aria-label={`Open listing ${item.listing.productName || "Untitled product"}`}
                >
                  {item.imageSrcs[0] ? (
                    <img className="recent-thumb" src={item.imageSrcs[0]} alt="" />
                  ) : (
                    <span className="recent-thumb recent-thumb-empty">
                      <ImageIcon size={15} strokeWidth={1.6} aria-hidden />
                    </span>
                  )}
                  <span className="recent-copy">
                    <span className="recent-name">
                      {item.listing.productName || "Untitled product"}
                    </span>
                    <span className="recent-meta">
                      <span className="recent-status">Draft</span>
                      <span className="recent-meta-sep" aria-hidden>
                        ·
                      </span>
                      {item.listing.category || "Uncategorised"} ·{" "}
                      {uiVersion === "lusion"
                        ? relativeTime(item.generatedAt)
                        : timeLabel(item.generatedAt)}
                    </span>
                    <span className="recent-extras">
                      <span className="recent-score-pill">
                        {itemScore}% ready
                      </span>
                      <span className="recent-platform">OLX</span>
                      <span className="recent-platform">FB</span>
                    </span>
                  </span>
                  <span className="recent-right">
                    <span className="recent-price-block">
                      <span className="recent-price">
                        {formatPrice(item.listing.suggestedPrice) || "No price"}
                      </span>
                      <span className="recent-price-label">
                        {item.listing.suggestedPrice
                          ? "AI estimate"
                          : "No estimate"}
                      </span>
                    </span>
                    <span className="recent-open">Open →</span>
                    <ArrowUpRight
                      className="recent-arrow"
                      size={14}
                      strokeWidth={1.9}
                      aria-hidden
                    />
                  </span>
                </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="dash-stack">
          {uiVersion === "frost" && (
            <section className="panel" aria-labelledby="readiness-title">
                    <div className="panel-head">
                      <div className="panel-title" id="readiness-title">
                        <span className="panel-title-icon" aria-hidden>
                          <Server size={14} strokeWidth={1.9} />
                        </span>
                        Studio readiness
                      </div>
                      <span className={`chip ${backendTone ? "chip-accent" : ""}`}>
                        {backendValue}
                      </span>
                    </div>
            
                    <div className="readiness-grid">
                      <div className="readiness-cell">
                        <span className="readiness-cell-label">
                          <Server size={11} strokeWidth={1.9} aria-hidden />
                          Backend
                        </span>
                        <span
                          className={`readiness-cell-value ${
                            backendOnline === true
                              ? "is-good"
                              : backendOnline === false
                                ? "is-bad"
                                : ""
                          }`}
                          title={BASE_URL}
                        >
                          {backendValue}
                        </span>
                      </div>
                      <div className="readiness-cell">
                        <span className="readiness-cell-label">
                          <Sparkles size={11} strokeWidth={1.9} aria-hidden />
                          Gemini
                        </span>
                        <span
                          className={`readiness-cell-value ${
                            config?.geminiConfigured
                              ? "is-good"
                              : config
                                ? "is-warn"
                                : ""
                          }`}
                        >
                          {geminiValue}
                        </span>
                      </div>
                      <div className="readiness-cell">
                        <span className="readiness-cell-label">
                          <Cpu size={11} strokeWidth={1.9} aria-hidden />
                          Model
                        </span>
                        <span className="readiness-cell-value is-model">
                          {config?.geminiModel ?? "—"}
                        </span>
                      </div>
                      <div className="readiness-cell">
                        <span className="readiness-cell-label">
                          <Upload size={11} strokeWidth={1.9} aria-hidden />
                          Uploads
                        </span>
                        <span className="readiness-cell-value">
                          {maxMb} MB · {formats}
                        </span>
                      </div>
                    </div>
            
                    <div className="readiness-session">
                      <span className="readiness-session-dot" aria-hidden />
                      Drafts stay in this browser session — nothing is uploaded to a
                      database.
                    </div>
            
                    <div className="readiness-foot">
                      <span>{hostOf(BASE_URL)}</span>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={onRetryConfig}
                      >
                        <RefreshCw size={10} strokeWidth={2} aria-hidden />
                        Recheck
                      </button>
                    </div>
                  </section>)}
        </div>
      </div>
    </div>
  );
}
