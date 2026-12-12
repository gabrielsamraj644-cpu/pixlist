/**
 * Helpers for the optional seller-provided product details.
 *
 * The photo alone cannot establish condition, model, specs or age. These
 * helpers keep the details object in one place, decide which fields are worth
 * asking for, and turn the answers into the plain-text block the backend
 * forwards to Gemini.
 */

import type { ProductDetails, ProductListing, ProductType } from "./types";

export const EMPTY_DETAILS: ProductDetails = {
  productType: "auto",
  condition: "",
  age: "",
  brand: "",
  model: "",
  processor: "",
  gpu: "",
  ram: "",
  storage: "",
  size: "",
  material: "",
  colour: "",
  dimensions: "",
  mrp: "",
  expiry: "",
  quantity: "",
  specs: "",
};

export const PRODUCT_TYPES: Array<{
  value: ProductType;
  label: string;
}> = [
  { value: "auto", label: "Auto-detect from photo" },
  { value: "electronics", label: "Electronics" },
  { value: "clothing", label: "Clothing & shoes" },
  { value: "furniture", label: "Furniture" },
  { value: "home", label: "Home & kitchen" },
  { value: "retail", label: "Retail / FMCG" },
  { value: "other", label: "Something else" },
];

export const CONDITIONS = ["New", "Like new", "Good", "Fair", "For parts"];

/** Dropdown options for computing-device specs (laptops, phones, tablets, computers). */
export const RAM_OPTIONS = [
  "2 GB",
  "4 GB",
  "8 GB",
  "16 GB",
  "32 GB",
  "64 GB",
  "More than 64 GB",
];

export const STORAGE_SIZE_OPTIONS = [
  "128 GB",
  "256 GB",
  "512 GB",
  "1 TB",
  "2 TB",
  "More than 2 TB",
];

export const STORAGE_TYPE_OPTIONS = ["SSD", "HDD"];

export type DetailField = keyof Omit<ProductDetails, "productType">;

/** Every free-text detail field (everything except the product type). */
const TEXT_FIELDS: DetailField[] = [
  "condition",
  "age",
  "brand",
  "model",
  "processor",
  "gpu",
  "ram",
  "storage",
  "size",
  "material",
  "colour",
  "dimensions",
  "mrp",
  "expiry",
  "quantity",
  "specs",
];

/** Labels and placeholders shared by the form and the prompt text. */
export const DETAIL_FIELD_META: Record<
  DetailField,
  { label: string; placeholder: string }
> = {
  condition: { label: "Condition", placeholder: "" },
  age: { label: "Age / usage", placeholder: "e.g. 2 years old, light use" },
  brand: { label: "Brand", placeholder: "e.g. Apple, IKEA, Nike" },
  model: { label: "Model / variant", placeholder: "e.g. iPhone 13 Pro" },
  processor: { label: "Processor", placeholder: "e.g. Apple M1" },
  gpu: { label: "GPU / graphics", placeholder: "e.g. NVIDIA RTX 4060, integrated" },
  ram: { label: "RAM", placeholder: "e.g. 8 GB" },
  storage: { label: "Storage", placeholder: "e.g. 256 GB SSD" },
  size: { label: "Size", placeholder: "e.g. M, EU 42, 32 × 30" },
  material: { label: "Material", placeholder: "e.g. cotton, oak, leather" },
  colour: { label: "Colour", placeholder: "e.g. black, navy, oak" },
  dimensions: {
    label: "Dimensions",
    placeholder: "e.g. 120 × 60 × 75 cm",
  },
  mrp: { label: "MRP / printed price", placeholder: "e.g. ₹49 printed MRP" },
  expiry: {
    label: "Expiry / best before",
    placeholder: "e.g. Exp 08/2027, best before 6 months",
  },
  quantity: {
    label: "Quantity / weight",
    placeholder: "e.g. 500 g, 750 ml, pack of 6",
  },
  specs: {
    label: "Other details",
    placeholder: "Anything else a buyer should know",
  },
};

/**
 * Fields worth showing for each product family. Shared facts (condition, age)
 * and the free-text "Other details" field are rendered separately so the form
 * stays short.
 */
export function fieldsForType(type: ProductType): DetailField[] {
  switch (type) {
    case "electronics":
      return ["brand", "model", "processor", "gpu", "ram", "storage", "colour"];
    case "clothing":
      return ["brand", "size", "material", "colour"];
    case "furniture":
      return ["brand", "dimensions", "material", "colour"];
    case "home":
      return ["brand", "model", "material", "dimensions", "colour"];
    case "retail":
      return ["brand", "model", "quantity", "mrp", "expiry"];
    default:
      return ["brand", "model", "colour"];
  }
}

/** Display label for a detail field; retail listings call `model` a variant/pack. */
export function labelFor(field: DetailField, type: ProductType): string {
  if (type === "retail" && field === "model") return "Variant / pack";
  return DETAIL_FIELD_META[field].label;
}

/** True when the seller has entered at least one detail. */
export function hasDetails(details: ProductDetails): boolean {
  return detailsCount(details) > 0;
}

/** Count of filled detail fields — used for compact UI labels. */
export function detailsCount(details: ProductDetails): number {
  return TEXT_FIELDS.filter((key) => details[key].trim().length > 0).length;
}

/**
 * Fill in any missing keys. Keeps reopening an older draft safe if its details
 * object predates a field added later.
 */
export function normaliseDetails(
  value?: Partial<ProductDetails> | null,
): ProductDetails {
  if (!value) return { ...EMPTY_DETAILS };

  const next: ProductDetails = { ...EMPTY_DETAILS };

  TEXT_FIELDS.forEach((key) => {
    const incoming = value[key];
    if (typeof incoming === "string") next[key] = incoming;
  });

  const type = value.productType;
  if (type && PRODUCT_TYPES.some((option) => option.value === type)) {
    next.productType = type;
  }

  return next;
}

/** Best-effort product family guess from the generated category. */
export function inferProductType(category: string): ProductType {
  const text = category.toLowerCase();
  if (
    /electron|phone|laptop|computer|camera|audio|console|tablet|watch|tv\b|tech/.test(
      text,
    )
  ) {
    return "electronics";
  }
  if (/cloth|shoe|sneaker|apparel|fashion|wear|jacket|dress/.test(text)) {
    return "clothing";
  }
  if (/furniture|chair|table|sofa|desk|shelf|cabinet|bed\b/.test(text)) {
    return "furniture";
  }
  if (
    /grocer|food|beverage|beauty|cosmetic|snack|detergent|personal care|household supplies|pet supplies|supplement/.test(
      text,
    )
  ) {
    return "retail";
  }
  if (/home|kitchen|cookware|decor|garden/.test(text)) {
    return "home";
  }
  return "other";
}

/** Human labels for /detect keys. */
export const DETECTION_LABELS: Record<string, string> = {
  laptop: "Laptop",
  phone: "Phone",
  tablet: "Tablet",
  computer: "Computer",
  electronics: "Electronics",
  clothing: "Clothing & shoes",
  furniture: "Furniture",
  home: "Home & kitchen",
  retail: "Retail / FMCG",
  other: "Other product",
};

/** Map a /detect key to the details-form product type. Computing devices
 *  (laptop/phone/tablet/computer) map to Electronics so their spec fields
 *  (RAM/storage/CPU/GPU) open automatically. Unknown keys stay "other". */
export function productTypeForDetection(detected: string): ProductType {
  const key = detected.toLowerCase();
  if (["laptop", "phone", "tablet", "computer", "electronics"].includes(key)) {
    return "electronics";
  }
  if (key === "clothing") return "clothing";
  if (key === "furniture") return "furniture";
  if (key === "home") return "home";
  if (key === "retail") return "retail";
  return "other";
}

const KNOWN_BRANDS = new Set([
  "dell", "hp", "lenovo", "apple", "samsung", "sony", "lg", "asus", "acer",
  "msi", "nike", "adidas", "puma", "zara", "ikea", "boat", "jbl", "bose",
  "canon", "nikon", "amul", "maggi", "parle", "boat",
]);

const KNOWN_COLOURS = [
  "black", "white", "red", "blue", "green", "yellow", "orange", "pink",
  "purple", "brown", "grey", "gray", "silver", "gold", "navy", "olive",
  "maroon", "beige", "cream", "transparent",
];

/**
 * Pre-fill optional details from what the AI reported seeing (its listing
 * copy), so a photo-only submission still ends with useful known fields.
 * Strictly extractive: product type from category, brand only from an
 * explicit "Brand:" feature or a known-brand title word, model only from
 * an explicit "Model:" feature, colour only when a known colour word
 * appears in the copy. Existing seller values are never overwritten.
 */
export function extractDetectedDetails(
  listing: ProductListing,
  current: ProductDetails,
): Partial<ProductDetails> {
  const found: Partial<ProductDetails> = {};

  if (current.productType === "auto") {
    const mapped = inferProductType(listing.category);
    if (mapped !== "other") found.productType = mapped;
  }

  const features = listing.keyFeatures.map((f) => f.trim()).filter(Boolean);
  const brandFeature = features.find((f) => /^brand\s*:/i.test(f))?.match(/:\s*(.+)$/)?.[1]?.trim();
  if (!current.brand.trim()) {
    const titleFirst = listing.productName.trim().split(/\s+/)[0] ?? "";
    if (brandFeature) found.brand = brandFeature;
    else if (KNOWN_BRANDS.has(titleFirst.toLowerCase().replace(/[^a-z&]/g, "")))
      found.brand = titleFirst;
  }

  const modelFeature = features.find((f) => /^model\s*:/i.test(f))?.match(/:\s*(.+)$/)?.[1]?.trim();
  if (!current.model.trim() && modelFeature) found.model = modelFeature;

  if (!current.colour.trim()) {
    const haystack = [listing.productName, ...features, listing.shortDescription]
      .join(" ")
      .toLowerCase();
    const colour = KNOWN_COLOURS.find((c) => new RegExp(`\\b${c}\\b`).test(haystack));
    if (colour) found.colour = colour[0].toUpperCase() + colour.slice(1);
  }

  return found;
}

export interface DetailStatus {
  type: ProductType;
  known: string[];
  missing: string[];
}

/**
 * Summarise what the estimate is grounded in and what is still unknown. Used
 * by the pricing panel so the UI never implies a verified market price.
 */
export function detailStatus(
  details?: ProductDetails | null,
  category = "",
): DetailStatus {
  const safe = normaliseDetails(details);
  const type =
    safe.productType === "auto" ? inferProductType(category) : safe.productType;
  const typeFields = fieldsForType(type);
  const coreFields: DetailField[] = ["condition", ...typeFields];
  const knownFields: DetailField[] = ["condition", "age", ...typeFields, "specs"];

  const known: string[] = [];
  const missing: string[] = [];

  knownFields.forEach((field) => {
    if (safe[field].trim()) known.push(labelFor(field, type));
  });

  coreFields.forEach((field) => {
    if (!safe[field].trim()) missing.push(labelFor(field, type));
  });

  return { type, known, missing };
}

export interface EstimateBasis {
  label: string;
  tone: "limited" | "partial" | "detailed";
  detail: string;
}

/**
 * Describe how much information the estimate is grounded in. This is about
 * the seller's inputs, not about market certainty, and must never be presented
 * as a confidence score from a pricing database.
 */
export function estimateBasis(status: DetailStatus): EstimateBasis {
  const missing = status.missing.length;

  if (missing === 0) {
    return {
      label: "Detailed basis",
      tone: "detailed",
      detail: "The key details for this product type were provided. The price is still an AI estimate, not a market lookup.",
    };
  }

  if (missing <= 2) {
    return {
      label: "Partial basis",
      tone: "partial",
      detail: `${missing} key detail${missing === 1 ? "" : "s"} missing. The estimate may be broader than it looks.`,
    };
  }

  return {
    label: "Limited basis",
    tone: "limited",
    detail: `${missing} key details missing. Expect a broad estimate rather than a precise value.`,
  };
}

/**
 * Build the `details` form value sent to POST /generate.
 * Returns an empty string when nothing was provided so callers can skip it.
 */
export function buildDetailsText(details: ProductDetails): string {
  const safe = normaliseDetails(details);
  const lines: string[] = [];

  const push = (label: string, value: string) => {
    const trimmed = value.trim();
    if (trimmed) lines.push(`${label}: ${trimmed}`);
  };

  const typeLabel = PRODUCT_TYPES.find(
    (option) => option.value === safe.productType,
  )?.label;
  if (safe.productType !== "auto" && typeLabel) {
    push("Product type", typeLabel);
  }

  push("Condition", safe.condition);
  push("Age / usage", safe.age);

  const shownFields = new Set<DetailField>(fieldsForType(safe.productType));
  fieldsForType(safe.productType).forEach((field) => {
    push(labelFor(field, safe.productType), safe[field]);
  });

  // Computing specs are collected for Electronics and Auto-detect alike (an
  // auto-detected photo may turn out to be a laptop, phone, tablet or
  // computer), so include them in the prompt text even when the type's
  // field list did not already include them.
  if (safe.productType === "auto" || safe.productType === "electronics") {
    (["processor", "gpu", "ram", "storage"] as DetailField[]).forEach(
      (field) => {
        if (!shownFields.has(field)) {
          push(DETAIL_FIELD_META[field].label, safe[field]);
        }
      },
    );
  }

  push("Other details", safe.specs);

  return lines.join("\n");
}
