/**
 * API client for the Pixlist backend.
 *
 * Base URL is configurable via the VITE_API_BASE_URL environment variable.
 * During local development this defaults to the FastAPI backend on port 8000.
 *
 * The frontend never stores or transmits the Gemini API key — that stays
 * server-side in the backend's .env.
 *
 * The backend returns snake_case keys. Everything is normalised here so the
 * rest of the application only sees the camelCase types in ./types.
 */

import { buildDetailsText } from "./details";
import { formatPrice } from "./price";
import type {
  ConfigResponse,
  GenerateResponse,
  ProductDetails,
  ProductListing,
} from "./types";

const API_PORT = "8000";

/**
 * Fall back to the host the frontend is served from so LAN demos keep working
 * when the machine's IPv4 address changes. Vite serves the app on :5173 and
 * the API listens on :8000, so localhost and 192.168.x.x both resolve.
 */
function defaultBaseUrl(): string {
  const { protocol, hostname } = window.location;
  const scheme = protocol === "https:" ? "https:" : "http:";
  return `${scheme}//${hostname || "localhost"}:${API_PORT}`;
}

export const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (window as unknown as { ENV_API_BASE_URL?: string }).ENV_API_BASE_URL ||
  defaultBaseUrl();

const DEFAULT_TIMEOUT_MS = 15_000;
const GENERATE_TIMEOUT_MS = 120_000;

/* ---------------------------------------------------------------------------
 * Low-level request helpers
 * --------------------------------------------------------------------------- */

function networkError(): Error {
  return new Error(
    `Could not reach the backend at ${BASE_URL}. Check that the FastAPI server is running and reachable.`,
  );
}

async function request(
  path: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(`${BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(
        "The request timed out. The backend may still be processing — please try again.",
      );
    }
    throw networkError();
  } finally {
    clearTimeout(timer);
  }
}

function detailFrom(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const detail = (body as { detail?: unknown }).detail;

  if (typeof detail === "string" && detail.trim()) return detail;

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (item && typeof item === "object") {
          const msg = (item as { msg?: unknown }).msg;
          return typeof msg === "string" ? msg : "";
        }
        return "";
      })
      .filter(Boolean);
    if (messages.length) return messages.join(" ");
  }

  return null;
}

async function errorFrom(response: Response, path: string): Promise<Error> {
  const body = await response.json().catch(() => null);
  const detail = detailFrom(body);
  if (detail) return new Error(detail);
  return new Error(
    `Request to ${path} failed (HTTP ${response.status}). Please try again.`,
  );
}

async function get<T>(path: string): Promise<T> {
  const response = await request(
    path,
    {
      method: "GET",
      headers: { Accept: "application/json" },
    },
    DEFAULT_TIMEOUT_MS,
  );

  if (!response.ok) throw await errorFrom(response, path);
  return (await response.json()) as T;
}

/* ---------------------------------------------------------------------------
 * Response normalisation
 * --------------------------------------------------------------------------- */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toTextList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(toText).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\r?\n|,(?=\s)|\n/)
      .map((item) => item.replace(/^[-•]\s*/, "").trim())
      .filter(Boolean);
  }
  return [];
}

function toKeywords(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map(toText).filter(Boolean).join(", ");
  }
  return toText(value);
}

function normaliseListing(raw: unknown): ProductListing {
  const source = asRecord(raw);

  return {
    productName: toText(source.productName ?? source.product_name),
    shortDescription: toText(
      source.shortDescription ?? source.short_description,
    ),
    detailedDescription: toText(
      source.detailedDescription ?? source.detailed_description,
    ),
    category: toText(source.category),
    keyFeatures: toTextList(source.keyFeatures ?? source.key_features),
    keywords: toKeywords(source.keywords),
    suggestedPrice: formatPrice(
      toText(source.suggestedPrice ?? source.suggested_price),
    ),
    suggestedPriceNote: toText(
      source.suggestedPriceNote ?? source.suggested_price_note,
    ),
  };
}

function normaliseTimestamp(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    // The backend emits Unix seconds; tolerate milliseconds too.
    return value < 1_000_000_000_000 ? value * 1000 : value;
  }
  if (typeof value === "string") {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
    }
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

function normaliseGenerateResponse(raw: unknown): GenerateResponse {
  const source = asRecord(raw);
  const listingSource = source.listing ?? source;

  return {
    listing: normaliseListing(listingSource),
    exportText: toText(source.exportText ?? source.export_text),
    generatedAt: normaliseTimestamp(source.generatedAt ?? source.generated_at),
  };
}

/* ---------------------------------------------------------------------------
 * Public API
 * --------------------------------------------------------------------------- */

/** Health check — used to confirm the backend is reachable. */
export async function checkHealth(): Promise<void> {
  await get<{ status: string }>("/health");
}

/** Fetch backend config (Gemini readiness, model, limits). */
export async function fetchConfig(): Promise<ConfigResponse> {
  const config = await get<ConfigResponse>("/config");
  return {
    geminiConfigured: Boolean(config.geminiConfigured),
    geminiModel: toText(config.geminiModel) || "Gemini",
    message: toText(config.message),
    maxUploadSizeMb:
      typeof config.maxUploadSizeMb === "number"
        ? config.maxUploadSizeMb
        : 10,
    allowedExtensions: Array.isArray(config.allowedExtensions)
      ? config.allowedExtensions.map(toText).filter(Boolean)
      : [".jpg", ".jpeg", ".png"],
    currency: toText(config.currency).toUpperCase() || "USD",
  };
}

/** First pass: classify the main product in the photos (assistive only). */
export async function detectProductType(files: File[]): Promise<string> {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));

  const response = await request(
    "/detect",
    { method: "POST", body: form },
    GENERATE_TIMEOUT_MS,
  );

  if (!response.ok) throw await errorFrom(response, "/detect");

  const payload = (await response.json()) as { detected?: unknown };
  return toText(payload.detected) || "other";
}

/** Upload one or more product photos and generate a listing. */
export async function generateListing(
  files: File[],
  details?: ProductDetails,
  currency?: string,
): Promise<GenerateResponse> {
  const form = new FormData();
  files.forEach((file) => form.append("files", file));
  if (currency) form.append("currency", currency);

  // Optional: seller-provided specs a photo cannot show. Omitted entirely when
  // empty so older backend behaviour is unchanged.
  if (details) {
    const detailsText = buildDetailsText(details);
    if (detailsText) form.append("details", detailsText);
  }

  const response = await request(
    "/generate",
    { method: "POST", body: form },
    GENERATE_TIMEOUT_MS,
  );

  if (!response.ok) throw await errorFrom(response, "/generate");

  return normaliseGenerateResponse(await response.json());
}
