import { useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  Check,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { ProductDetailsForm } from "./ProductDetails";
import { DETECTION_LABELS } from "../details";
import type {
  ConfigResponse,
  GenerationStatus,
  ProductDetails,
} from "../types";

interface GenerationPanelProps {
  generation: GenerationStatus;
  config: ConfigResponse | null;
  configLoading: boolean;
  configError: string | null;
  backendOnline: boolean | null;
  fileReady: boolean;
  detectedKey?: string | null;
  detectedFields?: string[];
  onLoadSampleWeak?: () => void;
  onLoadDemoFallback?: () => void;
  details: ProductDetails;
  onDetailsChange: (next: ProductDetails) => void;
  onGenerate: () => void;
  onReview: () => void;
  onRetryConfig: () => void;
}

// Honest pipeline: detection (when Auto) already ran at upload time. The
// main generation is ONE Gemini call that writes copy, category, keywords
// and price together; quality scoring then runs locally in the browser.
// Stage highlighting is elapsed-time based, so labels describe the pipeline
// rather than guaranteeing which sub-step is running inside the API call.
const STAGES = [
  { label: "Reading photo(s)", at: 0 },
  { label: "Gemini call — copy, category, keywords & price", at: 2 },
  { label: "Scoring quality in your browser", at: 10 },
];

function formatElapsed(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

function timeLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Long provider errors often arrive as a raw payload embedded in the message.
 * Show the readable part, keep the full text available behind "Technical details".
 */
function summariseError(message: string): {
  summary: string;
  detail: string | null;
  hint: string | null;
} {
  const text = message.trim();

  const withHint = (summary: string, detail: string | null, hint: string | null) => ({
    summary,
    detail,
    hint,
  });

  // Quota / rate limiting
  if (/quota|rate limit|429|resource_exhausted/i.test(text)) {
    return withHint(
      "Gemini is rate limited or out of quota right now.",
      text.length > 220 ? text : null,
      "Wait a minute and try again. If this keeps happening, check the quota for your Gemini API key.",
    );
  }

  // Transient availability
  if (/503|unavailable|overloaded|try again later|deadline/i.test(text)) {
    return withHint(
      "Gemini was temporarily unavailable while generating.",
      text.length > 220 ? text : null,
      "This is usually temporary. Try again — your photo and details are still here.",
    );
  }

  // Timeout
  if (/timed out|timeout/i.test(text)) {
    return withHint(
      "The request took longer than expected and was stopped.",
      text.length > 220 ? text : null,
      "Generation can be slow on large photos. Try again, or use a smaller image.",
    );
  }

  // Invalid image / upload problems
  if (/not a valid image|unsupported|could not decode|too large|empty/i.test(text)) {
    return withHint(text.split(/\.\s/)[0] + ".", null, "Replace the photo and try again.");
  }

  // e.g. "... {'error': {'code': 400, 'message': 'API key not valid...'}}"
  const providerMessage = text.match(
    /["']message["']\s*:\s*["']([^"']{4,})["']/,
  );
  if (providerMessage) {
    return withHint(
      providerMessage[1].replace(/\s+/g, " ").trim(),
      text,
      null,
    );
  }

  if (text.length > 220) {
    const sentence = text.match(/^[\s\S]+?[.!?](?=\s|$)/)?.[0];
    return withHint(
      sentence ? sentence.trim() : `${text.slice(0, 200).trim()}…`,
      text,
      null,
    );
  }

  return withHint(text, null, null);
}

type StatusTone = "ready" | "warn" | "idle";

function StatusItem({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: StatusTone;
}) {
  return (
    <span className={`studio-status-item is-${tone}`}>
      <span className="studio-status-dot" aria-hidden />
      <span className="studio-status-label">{label}</span>
      <span className="studio-status-value">{value}</span>
    </span>
  );
}

export function GenerationPanel({
  generation,
  config,
  configLoading,
  configError,
  backendOnline,
  fileReady,
  detectedKey,
  detectedFields,
  onLoadSampleWeak,
  onLoadDemoFallback,
  details,
  onDetailsChange,
  onGenerate,
  onReview,
  onRetryConfig,
}: GenerationPanelProps) {
  const [elapsed, setElapsed] = useState(0);
  const isGenerating = generation.state === "generating";
  const isDone = generation.state === "done";
  const errorCopy =
    generation.state === "error"
      ? summariseError(generation.message)
      : null;

  useEffect(() => {
    if (!isGenerating) {
      setElapsed(0);
      return;
    }

    const startedAt = Date.now();
    setElapsed(0);
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const activeStage = STAGES.reduce(
    (active, stage, index) => (elapsed >= stage.at ? index : active),
    0,
  );

  const backendLabel =
    backendOnline === null
      ? "Checking…"
      : backendOnline
        ? "Connected"
        : "Offline";

  const geminiLabel = config
    ? config.geminiConfigured
      ? config.geminiModel
      : "Not configured"
    : configLoading
      ? "Checking…"
      : "Unavailable";

  return (
    <aside className="studio-rail" aria-labelledby="generation-title">
      <div className="studio-rail-head">
        <span className="studio-step">02 · Generate</span>
        <span className="chip chip-soft">
          {config?.geminiModel ?? "Gemini"}
        </span>
      </div>

      <h2 className="studio-rail-title" id="generation-title">
        Tell Pixlist what the photo can't.
      </h2>
      <p className="studio-rail-sub">
        Add condition and specs if you have them. They keep the copy accurate
        and the price estimate honest.
      </p>

      {configError && (
        <div className="alert alert-warning" role="status">
          <AlertTriangle
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">
            <div className="alert-title">Configuration unavailable</div>
            <p>{configError}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm alert-action"
              onClick={onRetryConfig}
            >
              <RotateCcw size={11} strokeWidth={2} />
              Retry
            </button>
          </div>
        </div>
      )}

      {!configError && backendOnline === false && (
        <div className="alert alert-danger" role="status">
          <AlertCircle
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">
            <div className="alert-title">Backend is offline</div>
            <p>
              Generation needs the FastAPI server. Start it, then retry the
              connection.
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm alert-action"
              onClick={onRetryConfig}
            >
              <RotateCcw size={11} strokeWidth={2} />
              Retry connection
            </button>
            {onLoadDemoFallback && (
              <button
                type="button"
                className="btn btn-secondary btn-sm alert-action"
                onClick={onLoadDemoFallback}
              >
                <Sparkles size={11} strokeWidth={2} />
                Load saved example
              </button>
            )}
          </div>
        </div>
      )}

      {config && !config.geminiConfigured && (
        <div className="alert alert-warning" role="status">
          <AlertTriangle
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">
            <div className="alert-title">Gemini is not configured</div>
            <p>{config.message}</p>
            <p className="alert-hint">
              Add GEMINI_API_KEY to the backend .env file and restart the API.
              Upload and editing still work.
            </p>
          </div>
        </div>
      )}

      <ProductDetailsForm
        value={details}
        onChange={onDetailsChange}
        detectedFields={detectedFields}
        disabled={isGenerating}
      />

      {detectedKey && (
        <div className="detected-chip" role="status">
          <Sparkles size={12} strokeWidth={2} aria-hidden />
          <span>
            Detected from photo:{" "}
            <strong>{DETECTION_LABELS[detectedKey] ?? detectedKey}</strong>
            {["laptop", "phone", "tablet", "computer"].includes(detectedKey)
              ? " — computing specs are shown in Product details above."
              : " — detail fields updated below."}
          </span>
        </div>
      )}

      {onLoadSampleWeak && (
        <button
          type="button"
          className="btn btn-secondary btn-block demo-sample-btn"
          onClick={onLoadSampleWeak}
          disabled={isGenerating}
        >
          <Sparkles size={13} strokeWidth={2} aria-hidden />
          Load sample weak listing
        </button>
      )}

      <div className="studio-status-line" aria-label="Generation readiness">
        <StatusItem
          label="Photo"
          value={fileReady ? "Ready" : "Required"}
          tone={fileReady ? "ready" : "idle"}
        />
        <StatusItem
          label="Backend"
          value={backendLabel}
          tone={
            backendOnline === true
              ? "ready"
              : backendOnline === false
                ? "warn"
                : "idle"
          }
        />
        <StatusItem
          label="AI"
          value={geminiLabel}
          tone={
            config?.geminiConfigured ? "ready" : config ? "warn" : "idle"
          }
        />
      </div>

      <div className="generate-wrap">
        <button
          type="button"
          className={`btn btn-primary btn-lg btn-block${isGenerating ? " is-generating" : ""}`}
          onClick={onGenerate}
          disabled={!fileReady || isGenerating}
        >
          {isGenerating ? (
            <Loader2
              className="is-spinning"
              size={15}
              strokeWidth={2.2}
              aria-hidden
            />
          ) : (
            <Sparkles size={15} strokeWidth={2} aria-hidden />
          )}
          {isGenerating
            ? "Generating listing"
            : isDone
              ? "Regenerate listing"
              : generation.state === "error"
                ? "Try again"
                : "Generate listing"}
          {isGenerating && (
            <span className="generate-elapsed">
              {formatElapsed(elapsed)}
            </span>
          )}
        </button>

        <div className="generate-hint">
          {isGenerating
            ? "One Gemini call writes the copy, category, keywords and price together. Quality scoring runs in your browser right after it returns."
            : !fileReady
              ? "Upload a product photo to enable generation."
              : isDone
                ? "Happy with the draft? Refine it below or regenerate."
                : generation.state === "error"
                  ? "Your photo and details are still here. Retry when ready."
                  : "Uses Gemini vision to write a complete first draft."}
        </div>
      </div>

      {isGenerating && (
        <div className="gen-progress" aria-live="polite">
          <div className="gen-progress-head">
            <span>Running the Pixlist pipeline</span>
            <span className="gen-progress-time">
              {formatElapsed(elapsed)}
            </span>
          </div>
          <div className="gen-track" role="progressbar" aria-label="Generating">
            <span className="sr-only">Generating listing</span>
          </div>
          <div className="gen-stages">
            {STAGES.map((stage, index) => (
              <span
                key={stage.label}
                className={`gen-stage${
                  index < activeStage
                    ? " is-done"
                    : index === activeStage
                      ? " is-active"
                      : ""
                }`}
              >
                <span className="gen-stage-dot" />
                {stage.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {generation.state === "error" && errorCopy && (
        <div className="alert alert-danger" role="alert">
          <AlertCircle
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">
            <div className="alert-title">Generation failed</div>
            <p>{errorCopy.summary}</p>
            {errorCopy.detail && (
              <details className="alert-details">
                <summary>Technical details</summary>
                <pre>{errorCopy.detail}</pre>
              </details>
            )}
            {errorCopy.hint && (
              <p className="alert-hint">{errorCopy.hint}</p>
            )}
            {generation.previous && (
              <p className="alert-hint">
                Your previous draft is still shown below — nothing you entered
                was lost.
              </p>
            )}
            {/configuration|api key|configured|invalid/i.test(
              generation.message,
            ) && (
              <p className="alert-hint">
                Update GEMINI_API_KEY in the backend .env file, restart
                FastAPI, then try again.
              </p>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm alert-action"
              onClick={onGenerate}
              disabled={!fileReady}
            >
              <RotateCcw size={11} strokeWidth={2} />
              Try again
            </button>
            {onLoadDemoFallback && (
              <button
                type="button"
                className="btn btn-secondary btn-sm alert-action"
                onClick={onLoadDemoFallback}
              >
                <Sparkles size={11} strokeWidth={2} />
                Load saved example instead
              </button>
            )}
          </div>
        </div>
      )}

      {isDone && (
        <div className="gen-ready">
          <span className="gen-ready-icon" aria-hidden>
            <Check size={12} strokeWidth={3} />
          </span>
          <div className="gen-ready-copy">
            <div className="gen-ready-title">Listing ready</div>
            <div className="gen-ready-text">
              Drafted at {timeLabel(generation.generatedAt)} · review below
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onReview}
          >
            Review
            <ArrowDown size={11} strokeWidth={2} aria-hidden />
          </button>
        </div>
      )}

      {!configLoading && !config && !configError && (
        <div className="generate-hint">
          <Info size={11} strokeWidth={2} aria-hidden />
          AI configuration could not be read from the backend.
        </div>
      )}
    </aside>
  );
}
