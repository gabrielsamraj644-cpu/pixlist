import {
  ArrowRight,
  Camera,
  Copy,
  Download,
  History as HistoryIcon,
  Image as ImageIcon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE_OUT_EXPO, MOTION } from "../motion";
import { formatPrice } from "../price";
import type { SessionListing } from "../types";

interface HistoryProps {
  history: SessionListing[];
  onOpenListing: (item: SessionListing) => void;
  onDuplicateListing?: (id: string) => void;
  onDeleteListing?: (id: string) => void;
  onStartListing: () => void;
  uiVersion?: "frost" | "ledger";
}

function timeLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function tagCount(keywords: string): number {
  return keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean).length;
}

export function History({
  history,
  onOpenListing,
  onDuplicateListing,
  onDeleteListing,
  onStartListing,
  uiVersion = "frost",
}: HistoryProps) {
  return (
    <div className="history-view">
      <div className="history-toolbar">
        <div className="history-toolbar-copy">
          <span className="history-count">
            <HistoryIcon size={13} strokeWidth={1.9} aria-hidden />
            {history.length} {history.length === 1 ? "draft" : "drafts"} saved
            in this browser
          </span>
          <span className="history-note">
            Saved locally — survives refreshes. Photos are capped to keep
            storage small.
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onStartListing}
        >
          <Plus size={12} strokeWidth={2.2} aria-hidden />
          New listing
        </button>
      </div>

      {history.length === 0 ? (
        <section className="panel history-empty" aria-labelledby="history-empty-title">
          <span className="history-empty-icon" aria-hidden>
            <ImageIcon size={22} strokeWidth={1.5} />
          </span>
          <h2 className="history-empty-title" id="history-empty-title">
            No drafts to revisit yet
          </h2>
          <p className="history-empty-text">
            Generate your first listing and it will appear here, ready to
            reopen, refine and export again. Published listings are not tracked.
          </p>
          <div className="history-empty-steps" aria-label="How drafts work">
            <span className="history-empty-step">
              <span className="history-empty-step-icon" aria-hidden>
                <Camera size={12} strokeWidth={1.9} />
              </span>
              Upload a product photo
            </span>
            <span className="history-empty-step">
              <span className="history-empty-step-icon" aria-hidden>
                <SlidersHorizontal size={12} strokeWidth={1.9} />
              </span>
              Generate and refine the draft
            </span>
            <span className="history-empty-step">
              <span className="history-empty-step-icon" aria-hidden>
                <Download size={12} strokeWidth={1.9} />
              </span>
              Export, or reopen it here
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onStartListing}
          >
            <Sparkles size={13} strokeWidth={2} aria-hidden />
            Create a listing
          </button>
        </section>
      ) : (
        <div className="history-grid">
          <AnimatePresence mode="popLayout" initial={false}>
          {history.map((item, index) => {
            const tags = tagCount(item.listing.keywords);
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  transition: {
                    duration: MOTION.entrance / 1000,
                    delay: Math.min(
                      index * (MOTION.historyStagger / 1000),
                      0.42,
                    ),
                    ease: EASE_OUT_EXPO,
                  },
                }}
                exit={{
                  opacity: 0,
                  scale: 0.96,
                  height: 0,
                  paddingTop: 0,
                  paddingBottom: 0,
                  transition: {
                    duration: MOTION.historyExit / 1000,
                    ease: EASE_OUT_EXPO,
                  },
                }}
                className="history-card"
              >
                <button
                  type="button"
                  className="history-card-main"
                  onClick={() => onOpenListing(item)}
                  aria-label={`Open draft ${item.listing.productName || "Untitled product"}`}
                >
                <span className="history-thumb">
                  {item.imageSrcs[0] ? (
                    <img src={item.imageSrcs[0]} alt="" />
                  ) : (
                    <span className="history-thumb-empty" aria-hidden>
                      <ImageIcon size={20} strokeWidth={1.5} />
                    </span>
                  )}
                  <span className="history-thumb-chip">
                    {uiVersion === "ledger" ? "Draft" : "Unpublished draft"}
                  </span>
                </span>

                <span className="history-card-body">
                  <span className="history-card-cat">
                    {item.listing.category || "Uncategorised"}
                  </span>
                  <span className="history-card-title">
                    {item.listing.productName || "Untitled product"}
                  </span>
                  <span className="history-card-meta">
                    {timeLabel(item.generatedAt)} · {tags}{" "}
                    {tags === 1 ? "tag" : "tags"}
                  </span>
                </span>

                <span className="history-card-foot">
                  <span className="history-card-price-block">
                    <span className="history-card-price">
                      {formatPrice(item.listing.suggestedPrice) || "No price"}
                    </span>
                    <span className="history-card-price-label">
                      {item.listing.suggestedPrice
                        ? "AI estimate"
                        : "No estimate"}
                    </span>
                  </span>
                  <span className="history-card-open">
                    Open draft
                    <ArrowRight size={12} strokeWidth={2.2} aria-hidden />
                  </span>
                </span>
                </button>
                <div className="history-card-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onDuplicateListing?.(item.id)}
                    disabled={!onDuplicateListing}
                  >
                    <Copy size={12} strokeWidth={2} aria-hidden />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm history-delete-btn"
                    onClick={() => onDeleteListing?.(item.id)}
                    disabled={!onDeleteListing}
                  >
                    <Trash2 size={12} strokeWidth={2} aria-hidden />
                    Delete
                  </button>
                </div>
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
