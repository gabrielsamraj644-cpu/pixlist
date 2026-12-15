/**
 * Shared types for the Pixlist frontend.
 *
 * The FastAPI backend returns snake_case field names (product_name,
 * key_features, export_text, generated_at). The API client normalises those
 * into the camelCase shapes below so components never have to guess which
 * naming convention they are dealing with.
 */

/** Shape of a generated product listing (normalised). */
export interface ProductListing {
  productName: string;
  shortDescription: string;
  detailedDescription: string;
  category: string;
  keyFeatures: string[];
  keywords: string;
  suggestedPrice: string;
  suggestedPriceNote: string;
}

/** Product families that change which detail fields are worth asking for. */
export type ProductType =
  | "auto"
  | "electronics"
  | "clothing"
  | "furniture"
  | "home"
  | "retail"
  | "other";

/**
 * Seller-provided specs that a photo cannot reliably show. Optional, but they
 * ground the AI copy and price estimate in facts instead of guesses.
 *
 * Every value is optional. Only the fields relevant to `productType` are shown
 * in the studio, and only non-empty values are sent to the backend.
 */
export interface ProductDetails {
  productType: ProductType;
  condition: string;
  age: string;
  brand: string;
  model: string;
  processor: string;
  gpu: string;
  ram: string;
  storage: string;
  size: string;
  material: string;
  colour: string;
  dimensions: string;
  mrp: string;
  expiry: string;
  quantity: string;
  specs: string;
}

/** Response payload from GET /config. */
export interface ConfigResponse {
  geminiConfigured: boolean;
  geminiModel: string;
  message: string;
  maxUploadSizeMb: number;
  allowedExtensions: string[];
  /** Currency code the backend uses for AI price estimates (e.g. "USD"). */
  currency: string;
}

/** Top-level application views. */
export type AppView = "overview" | "studio" | "history";

/** A generated listing kept in memory for this browser session. */
export interface SessionListing {
  id: string;
  listing: ProductListing;
  exportText: string;
  generatedAt: number;
  imageSrcs: string[];
  files: File[];
  details?: ProductDetails;
}

/** Normalised response payload from POST /generate. */
export interface GenerateResponse {
  listing: ProductListing;
  exportText: string;
  generatedAt: number;
}

/** Lightweight status used by the UI to track generation state. */
export type GenerationStatus =
  | { state: "idle" }
  | { state: "generating" }
  | {
      state: "done";
      listing: ProductListing;
      exportText: string;
      generatedAt: number;
      /** Loaded via a demo sample pill (demo data, not AI output). */
      sample?: boolean;
      /** Which built-in demo sample is loaded (drives "Fix this" rewrites). */
      sampleKind?: "jacket" | "headphones";
      /** Loaded via demo fallback after an API failure (saved example). */
      demo?: boolean;
    }
  | {
      state: "error";
      message: string;
      /** A previously generated draft, kept so a failed retry loses nothing. */
      previous?: {
        listing: ProductListing;
        exportText: string;
        generatedAt: number;
      };
    };
