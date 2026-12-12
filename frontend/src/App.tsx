import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Loader2,
  Menu,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { UploadZone, type UploadState } from "./components/UploadZone";
import { GenerationPanel } from "./components/GenerationPanel";
import { ListingResults } from "./components/ListingResults";
import { Dashboard } from "./components/Dashboard";
import { History } from "./components/History";
import { Sidebar } from "./components/Sidebar";
import { ToastProvider } from "./components/Toast";
import { BASE_URL, checkHealth, fetchConfig, generateListing } from "./api";
import { EMPTY_DETAILS, normaliseDetails } from "./details";
import type {
  AppView,
  ConfigResponse,
  GenerationStatus,
  ProductDetails,
  SessionListing,
} from "./types";

const EMPTY_UPLOAD: UploadState = {
  files: [],
  previews: [],
  error: null,
  ready: false,
};

const WORKFLOW_STEPS = ["Upload", "Generate", "Refine", "Export"];

const VIEW_META: Record<AppView, { title: string; description: string; crumb: string }> = {
  overview: {
    title: "Overview",
    description:
      "Your product studio, session activity and AI readiness at a glance.",
    crumb: "Overview",
  },
  studio: {
    title: "Create listing",
    description: "Upload a product photo and shape a listing ready to publish.",
    crumb: "Create listing",
  },
  history: {
    title: "Listing history",
    description: "Reopen a draft from this session and keep refining it.",
    crumb: "History",
  },
};

function workflowState(
  index: number,
  hasFile: boolean,
  generation: GenerationStatus,
): "done" | "active" | "upcoming" {
  if (generation.state === "done") {
    if (index < 2) return "done";
    if (index === 2) return "active";
    return "upcoming";
  }

  if (generation.state === "generating") {
    if (index === 0) return "done";
    if (index === 1) return "active";
    return "upcoming";
  }

  if (hasFile) {
    if (index === 0) return "done";
    if (index === 1) return "active";
    return "upcoming";
  }

  return index === 0 ? "active" : "upcoming";
}

function Workflow({
  hasFile,
  generation,
}: {
  hasFile: boolean;
  generation: GenerationStatus;
}) {
  return (
    <div className="workflow" aria-label="Listing workflow">
      {WORKFLOW_STEPS.map((label, index) => {
        const state = workflowState(index, hasFile, generation);
        return (
          <div
            key={label}
            className={`workflow-step${
              state === "done"
                ? " is-done"
                : state === "active"
                  ? " is-active"
                  : ""
            }`}
            aria-current={state === "active" ? "step" : undefined}
          >
            <span className="workflow-index" aria-hidden>
              {state === "done" ? (
                <Check size={9} strokeWidth={3} />
              ) : state === "active" &&
                generation.state === "generating" &&
                index === 1 ? (
                <Loader2 className="is-spinning" size={9} strokeWidth={2.4} />
              ) : (
                index + 1
              )}
            </span>
            {label}
          </div>
        );
      })}
    </div>
  );
}

function BackendPill({ online }: { online: boolean | null }) {
  const label =
    online === null
      ? "Checking backend"
      : online
        ? "Backend online"
        : "Backend offline";

  return (
    <span
      className={`status-pill${
        online === true ? " is-online" : online === false ? " is-offline" : ""
      }`}
      title={`${label} · ${BASE_URL}`}
      aria-label={`${label} · ${BASE_URL}`}
    >
      <span className="status-dot" aria-hidden />
      <span className="status-label">{label}</span>
    </span>
  );
}

export default function App() {
  const [view, setView] = useState<AppView>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState>(EMPTY_UPLOAD);
  const [details, setDetails] = useState<ProductDetails>(EMPTY_DETAILS);
  const [generation, setGeneration] = useState<GenerationStatus>({
    state: "idle",
  });
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [history, setHistory] = useState<SessionListing[]>([]);
  const scrollTimer = useRef<number | null>(null);

  /* -------------------------------------------------------------------------
   * Backend status and configuration
   * ----------------------------------------------------------------------- */

  const loadConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const nextConfig = await fetchConfig();
      setConfig(nextConfig);
      setConfigError(null);
    } catch (error) {
      setConfigError(
        error instanceof Error
          ? error.message
          : "Could not read the backend configuration.",
      );
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    let alive = true;
    let timer: number | undefined;

    const tick = async () => {
      try {
        await checkHealth();
        if (alive) setBackendOnline(true);
      } catch {
        if (alive) setBackendOnline(false);
      }
      if (alive) timer = window.setTimeout(tick, 15_000);
    };

    void tick();

    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  useEffect(
    () => () => {
      if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const refreshStatus = useCallback(async () => {
    setBackendOnline(null);
    try {
      await checkHealth();
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    }
    await loadConfig();
  }, [loadConfig]);

  /* -------------------------------------------------------------------------
   * Studio actions
   * ----------------------------------------------------------------------- */

  const scrollToEditor = useCallback(() => {
    if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      document
        .getElementById("listing-editor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 160);
  }, []);

  const handleUploadChange = useCallback((next: UploadState) => {
    setUpload(next);
    setGeneration((previous) => {
      if (previous.state === "generating") return previous;
      if (previous.state === "done" || previous.state === "error") {
        return { state: "idle" };
      }
      return previous;
    });
  }, []);

  const handleGenerate = useCallback(async () => {
    const files = upload.files;
    if (!files.length || generation.state === "generating") return;

    // Keep a previously generated draft so a failed regeneration does not
    // silently discard work the seller has already reviewed.
    const previous =
      generation.state === "done"
        ? {
            listing: generation.listing,
            exportText: generation.exportText,
            generatedAt: generation.generatedAt,
          }
        : generation.state === "error"
          ? generation.previous
          : undefined;

    // Clear any earlier error so the progress state is honest.
    setGeneration({ state: "generating" });

    try {
      const result = await generateListing(files, details);
      setGeneration({
        state: "done",
        listing: result.listing,
        exportText: result.exportText,
        generatedAt: result.generatedAt,
      });

      const entry: SessionListing = {
        id: `${result.generatedAt}-${Math.random().toString(36).slice(2, 7)}`,
        listing: result.listing,
        exportText: result.exportText,
        generatedAt: result.generatedAt,
        imageSrcs: [...upload.previews],
        files: [...files],
        details,
      };
      setHistory((previousHistory) => [entry, ...previousHistory].slice(0, 8));
      scrollToEditor();
    } catch (error) {
      setGeneration({
        state: "error",
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred. Please try again.",
        previous,
      });
    }
  }, [generation, scrollToEditor, upload.files, upload.previews, details]);

  const handleStartOver = useCallback(() => {
    setUpload(EMPTY_UPLOAD);
    setDetails(EMPTY_DETAILS);
    setGeneration({ state: "idle" });
    setView("studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleNavigate = useCallback((next: AppView) => {
    setView(next);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleOpenSession = useCallback(
    (item: SessionListing) => {
      setUpload({
        files: [...item.files],
        previews: [...item.imageSrcs],
        error: null,
        ready: true,
      });
      setDetails(normaliseDetails(item.details));
      setGeneration({
        state: "done",
        listing: item.listing,
        exportText: item.exportText,
        generatedAt: item.generatedAt,
      });
      setView("studio");
      setMobileOpen(false);
      scrollToEditor();
    },
    [scrollToEditor],
  );

  const isStudio = view === "studio";
  const canReset =
    Boolean(upload.files.length || upload.error) ||
    generation.state !== "idle";
  const isGenerating = generation.state === "generating";

  const meta = VIEW_META[view];
  const pageTitle = meta.title;
  const pageDescription = meta.description;
  const breadcrumb = meta.crumb;

  return (
    <ToastProvider>
      <div className="app-shell">
        <Sidebar
          view={view}
          onNavigate={handleNavigate}
          onClose={() => setMobileOpen(false)}
          mobileOpen={mobileOpen}
          backendOnline={backendOnline}
          config={config}
          historyCount={history.length}
        />

        {mobileOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}

        <div className="app-body">
          <div className="main-shell">
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="icon-btn mobile-menu"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={17} strokeWidth={2} />
              </button>

              <div className="topbar-copy">
                <div className="breadcrumb">
                  <span>Workspace</span>
                  <span className="breadcrumb-sep">/</span>
                  <span className="breadcrumb-current">{breadcrumb}</span>
                </div>
                <h1 className="page-title">{pageTitle}</h1>
                <p className="page-desc">{pageDescription}</p>
              </div>
            </div>

            <div className="topbar-actions">
              <BackendPill online={backendOnline} />

              {isStudio ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleStartOver}
                  disabled={!canReset || isGenerating}
                >
                  <RotateCcw size={13} strokeWidth={2} aria-hidden />
                  <span className="btn-label">Start over</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleNavigate("studio")}
                >
                  <Sparkles size={13} strokeWidth={2} aria-hidden />
                  <span className="btn-label">Create listing</span>
                </button>
              )}
            </div>
          </header>

          <main className="page-content">
            <div hidden={view !== "studio"}>
              <Workflow hasFile={upload.ready} generation={generation} />

              <div className="studio-surface">
                <section
                  className="studio-stage"
                  aria-labelledby="image-stage-title"
                >
                  <div className="studio-stage-head">
                    <div>
                      <span className="studio-step">01 · Product photo</span>
                      <h2 className="studio-stage-title" id="image-stage-title">
                        Start with one clear photo
                      </h2>
                      <p className="studio-stage-sub">
                        Natural light and a clean backdrop give the AI the best
                        read.
                      </p>
                    </div>
                    <span
                      className={`chip${upload.ready ? " chip-accent" : ""}`}
                    >
                      {upload.ready ? "Ready" : "Required"}
                    </span>
                  </div>
                  <div className="studio-stage-body">
                    <UploadZone
                      config={config}
                      value={upload}
                      onChange={handleUploadChange}
                      disabled={isGenerating}
                    />
                  </div>
                </section>

                <GenerationPanel
                  generation={generation}
                  config={config}
                  configLoading={configLoading}
                  configError={configError}
                  backendOnline={backendOnline}
                  fileReady={upload.ready}
                  details={details}
                  onDetailsChange={setDetails}
                  onGenerate={handleGenerate}
                  onReview={scrollToEditor}
                  onRetryConfig={refreshStatus}
                />
              </div>

              {generation.state === "done" && (
                <motion.div
                  key={generation.generatedAt}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
                >
                  <ListingResults
                    listing={generation.listing}
                    imageSrcs={upload.previews}
                    generatedAt={generation.generatedAt}
                    details={details}
                    currency={config?.currency}
                  />
                </motion.div>
              )}

              {generation.state === "error" && generation.previous && (
                <motion.div
                  key={`previous-${generation.previous.generatedAt}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
                >
                  <div className="editor-stale-note" role="status">
                    <span className="editor-stale-dot" aria-hidden />
                    <span>
                      Regeneration failed, so your previous draft is still shown
                      below. Your details and edits were not discarded.
                    </span>
                  </div>
                  <ListingResults
                    listing={generation.previous.listing}
                    imageSrcs={upload.previews}
                    generatedAt={generation.previous.generatedAt}
                    details={details}
                    currency={config?.currency}
                  />
                </motion.div>
              )}
            </div>

            <div hidden={view !== "overview"}>
              <Dashboard
                config={config}
                configLoading={configLoading}
                configError={configError}
                backendOnline={backendOnline}
                history={history}
                onStartListing={() => handleNavigate("studio")}
                onOpenListing={handleOpenSession}
                onViewHistory={() => handleNavigate("history")}
                onRetryConfig={refreshStatus}
              />
            </div>

            <div hidden={view !== "history"}>
              <History
                history={history}
                onOpenListing={handleOpenSession}
                onStartListing={() => handleNavigate("studio")}
              />
            </div>
          </main>

          <footer className="page-footer">
            <span>
              <strong>Pixlist</strong> · Product studio
            </span>
            <span>Prices are AI estimates — review before publishing.</span>
          </footer>
          </div>
        </div>
      </div>
    </ToastProvider>
  );
}
