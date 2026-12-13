import {
  History as HistoryIcon,
  LayoutDashboard,
  Sparkles,
  X,
} from "lucide-react";
import { motion } from "framer-motion";
import { EASE_OUT_EXPO, MOTION } from "../motion";
import type { AppView, ConfigResponse } from "../types";
import { useCountUp } from "../useCountUp";
import Wordmark from "./Wordmark";

interface SidebarProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  onClose: () => void;
  mobileOpen: boolean;
  backendOnline: boolean | null;
  config: ConfigResponse | null;
  historyCount: number;
  uiVersion?: "frost" | "ledger";
}

type StatusTone = "ready" | "warn" | "offline";

function statusFor(
  backendOnline: boolean | null,
  config: ConfigResponse | null,
): { tone: StatusTone; title: string; text: string } {
  if (backendOnline === false) {
    return {
      tone: "offline",
      title: "Backend offline",
      text: "Start the FastAPI server to reconnect.",
    };
  }

  if (!config) {
    return {
      tone: "warn",
      title: backendOnline ? "Reading AI configuration" : "Checking connection",
      text: "Status updates automatically.",
    };
  }

  if (!config.geminiConfigured) {
    return {
      tone: "warn",
      title: "Gemini not configured",
      text: "Add GEMINI_API_KEY to the backend .env file.",
    };
  }

  return {
    tone: "ready",
    title: "Gemini ready",
    text: `${config.geminiModel} · image analysis`,
  };
}

const NAV_ITEMS: Array<{
  view: AppView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { view: "overview", label: "Overview", icon: LayoutDashboard },
  { view: "studio", label: "Create listing", icon: Sparkles },
  { view: "history", label: "History", icon: HistoryIcon },
];

export function Sidebar({
  view,
  onNavigate,
  onClose,
  mobileOpen,
  backendOnline,
  config,
  historyCount,
  uiVersion = "frost",
}: SidebarProps) {
  const status = statusFor(backendOnline, config);
  const animatedHistoryCount = useCountUp(historyCount);

  return (
    <aside className={`sidebar${mobileOpen ? " is-open" : ""}`}>
      <div className="brand">
        <Wordmark uiVersion={uiVersion} />
        <button
          type="button"
          className="sidebar-close icon-btn"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <X size={16} strokeWidth={2} />
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Workspace">
        <div className="nav-label">Workspace</div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.view;
          return (
            <button
              key={item.view}
              type="button"
              className={`nav-item${active ? " is-active" : ""}`}
              onClick={() => {
                onNavigate(item.view);
                onClose();
              }}
              aria-current={active ? "page" : undefined}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active-indicator"
                  className="nav-active-indicator"
                  transition={{
                    duration: MOTION.navIndicator / 1000,
                    ease: EASE_OUT_EXPO,
                  }}
                  aria-hidden
                />
              )}
              <Icon
                className="nav-icon"
                size={16}
                strokeWidth={1.9}
                aria-hidden
              />
              <span className="nav-text">{item.label}</span>
              {item.view === "history" && historyCount > 0 && (
                <span className="nav-count" aria-label={`${historyCount} drafts`}>
                  {animatedHistoryCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-spacer" />

      {uiVersion === "ledger" ? (
        <div className="sidebar-status sidebar-status--minimal" aria-live="polite">
          <span
            className={`sidebar-status-dot${
              status.tone === "ready"
                ? " is-ready"
                : status.tone === "offline"
                  ? " is-offline"
                  : ""
            }`}
          />
          <span>AI Ready · Local storage</span>
        </div>
      ) : (
        <div className="sidebar-status" aria-live="polite">
          <div className="sidebar-status-head">
            <span
              className={`sidebar-status-dot${
                status.tone === "ready"
                  ? " is-ready"
                  : status.tone === "offline"
                    ? " is-offline"
                    : ""
              }`}
            />
            {status.title}
          </div>
          <div className="sidebar-status-text">{status.text}</div>
        </div>
      )}

      <div className="sidebar-footer">
        <span>Local session · browser only</span>
      </div>
    </aside>
  );
}
