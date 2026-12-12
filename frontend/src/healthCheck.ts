/**
 * Listing Health Check for Pixlist.
 *
 * Scores the editable draft on completeness, specificity, and keyword
 * coverage, and names the weakest fields with a concrete fix for each.
 * Pure and deterministic: the same draft always gets the same score, and
 * the score updates live as the seller edits, so improvement is measured
 * rather than claimed.
 */

import type { ProductDetails, ProductListing, ProductType } from "./types";
import { inferProductType } from "./details.ts";
import { formatPrice, isCleanPriceRange } from "./price.ts";

export type HealthStatus = "pass" | "warn" | "fail";

export interface HealthCheckItem {
  id: string;
  label: string;
  status: HealthStatus;
  /** What was found in the draft. */
  detail: string;
  /** How to fix it. Only present for warn/fail items. */
  suggestion?: string;
  /** Custom point deduction overriding the default fail/warn cost. */
  points?: number;
}

export interface HealthReport {
  /** 0-100. Starts at 100; each fail costs 10 points, each warn costs 6. */
  score: number;
  grade: "Excellent" | "Good" | "Fair" | "Needs work";
  checks: HealthCheckItem[];
  /** Non-passing checks, failures first, in checklist order within a tier. */
  issues: HealthCheckItem[];
}

/** Vague marketing filler the generation prompt also forbids. */
const HYPE_PHRASES = [
  "premium quality",
  "must-have",
  "must have",
  "elevate your",
  "look no further",
  "unleash",
  "stunning",
  "best in the market",
  "top quality",
  "game changer",
  "game-changer",
  "unbeatable",
  "perfect for anyone",
] as const;

/** Condition claims are only grounded when the seller stated a condition. */
const CONDITION_PHRASES = [
  "like new",
  "excellent condition",
  "mint condition",
  "perfect condition",
  "brand new",
  "pristine condition",
] as const;

const FAIL_COST = 10;
const WARN_COST = 6;

function clean(value: string): string {
  return value.trim();
}

function keywordList(keywords: string): string[] {
  return keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

function duplicateCount(values: string[]): number {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const value of values) {
    const key = value.toLowerCase();
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  }
  return duplicates;
}

function phraseHits(text: string, phrases: readonly string[]): string[] {
  return phrases.filter((phrase) => text.includes(phrase));
}

/**
 * Evaluate a listing draft. `details` is the optional seller-provided
 * product details; when a condition was provided, condition wording in the
 * copy counts as grounded instead of invented.
 */
export function evaluateListingHealth(
  listing: ProductListing,
  details?: ProductDetails,
): HealthReport {
  const checks: HealthCheckItem[] = [];
  const add = (item: HealthCheckItem) => checks.push(item);

  const title = clean(listing.productName);
  const shortDesc = clean(listing.shortDescription);
  const detailedDesc = clean(listing.detailedDescription);
  const category = clean(listing.category);
  const features = listing.keyFeatures.map(clean).filter(Boolean);
  const keywords = keywordList(listing.keywords);
  const price = clean(listing.suggestedPrice);
  const priceNote = clean(listing.suggestedPriceNote);

  // --- Title -------------------------------------------------------------
  if (!title) {
    add({
      id: "title-present",
      label: "Title",
      status: "fail",
      detail: "The title is empty.",
      suggestion: "Write a specific title: what it is, plus brand, model, or size when known.",
    });
  } else if (title.length < 20) {
    add({
      id: "title-present",
      label: "Title",
      status: "warn",
      detail: `Only ${title.length} characters — quite short for search.`,
      suggestion: "Add a known brand, model, size, or key trait if you have one. Never guess.",
    });
  } else if (title.length > 140) {
    add({
      id: "title-present",
      label: "Title",
      status: "warn",
      detail: `${title.length} characters — some marketplaces truncate titles around 140.`,
      suggestion: "Lead with the most important words and trim the rest.",
    });
  } else {
    add({
      id: "title-present",
      label: "Title",
      status: "pass",
      detail: `${title.length} characters.`,
    });
  }

  // --- Title specificity -----------------------------------------------------
  // A searchable title names the thing: enough descriptive words, and when the
  // seller provided brand/model, the title should actually contain them.
  const titleWords = title.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const detailBrand = clean(details?.brand ?? "");
  const detailModel = clean(details?.model ?? "");
  const missingSpecifics: string[] = [];
  if (detailBrand && !title.toLowerCase().includes(detailBrand.toLowerCase())) {
    missingSpecifics.push(`brand "${detailBrand}"`);
  }
  if (detailModel && !title.toLowerCase().includes(detailModel.toLowerCase())) {
    missingSpecifics.push(`model "${detailModel}"`);
  }
  if (titleWords.length < 4) {
    add({
      id: "title-specificity",
      label: "Title specificity",
      status: "warn",
      detail:
        titleWords.length === 0
          ? "No title words to assess."
          : `Only ${titleWords.length} descriptive word${titleWords.length === 1 ? "" : "s"} in the title.`,
      suggestion:
        "Name the item specifically: brand, model, colour, size or one key trait — only facts you know.",
    });
  } else if (missingSpecifics.length > 0) {
    add({
      id: "title-specificity",
      label: "Title specificity",
      status: "warn",
      detail: `Title is missing ${missingSpecifics.join(" and ")} that you provided.`,
      suggestion: "Add the provided brand/model to the title so buyers searching for them find it.",
    });
  } else {
    add({
      id: "title-specificity",
      label: "Title specificity",
      status: "pass",
      detail: `${titleWords.length} descriptive words, including provided brand/model where given.`,
    });
  }

  // --- Short description ---------------------------------------------------
  if (!shortDesc) {
    add({
      id: "short-description",
      label: "Short description",
      status: "fail",
      detail: "No short description for search results.",
      suggestion: "Write one or two sentences saying what it is and who it is for.",
    });
  } else if (shortDesc.length < 40) {
    add({
      id: "short-description",
      label: "Short description",
      status: "warn",
      detail: `Only ${shortDesc.length} characters — thin for a search snippet.`,
      suggestion: "Add one concrete, visible fact: material, size, or standout trait.",
    });
  } else {
    add({
      id: "short-description",
      label: "Short description",
      status: "pass",
      detail: `${shortDesc.length} characters.`,
    });
  }

  // --- Detailed description ------------------------------------------------
  if (!detailedDesc) {
    add({
      id: "detailed-description",
      label: "Full description",
      status: "fail",
      detail: "The main description is empty.",
      suggestion: "Describe what is included and any visible traits a buyer would check.",
    });
  } else if (detailedDesc.length < 120) {
    add({
      id: "detailed-description",
      label: "Full description",
      status: "warn",
      detail: `Only ${detailedDesc.length} characters — buyers get little to go on.`,
      suggestion: "Expand with visible details only: finish, fit, compartments, what's in the box.",
    });
  } else {
    add({
      id: "detailed-description",
      label: "Full description",
      status: "pass",
      detail: `${detailedDesc.length} characters.`,
    });
  }

  // --- Category -------------------------------------------------------------
  if (!category) {
    add({
      id: "category",
      label: "Category",
      status: "fail",
      detail: "No category set.",
      suggestion: "Pick the broad category buyers browse in, e.g. Clothing or Electronics.",
    });
  } else {
    add({
      id: "category",
      label: "Category",
      status: "pass",
      detail: category,
    });
  }

  // --- Key features ---------------------------------------------------------
  const featureDuplicates = duplicateCount(features);
  if (features.length === 0) {
    add({
      id: "features-count",
      label: "Key features",
      status: "fail",
      detail: "No key features listed.",
      suggestion: "Add 3–6 concrete, visible features buyers compare on.",
    });
  } else if (features.length < 3) {
    add({
      id: "features-count",
      label: "Key features",
      status: "warn",
      detail: `Only ${features.length} feature${features.length === 1 ? "" : "s"} — most buyers compare at least three.`,
      suggestion: "Add more visible facts: material, size, pockets, compatibility.",
    });
  } else if (features.length > 6) {
    add({
      id: "features-count",
      label: "Key features",
      status: "warn",
      detail: `${features.length} features — a long list dilutes the strongest points.`,
      suggestion: "Trim to the six strongest, most concrete features.",
    });
  } else {
    add({
      id: "features-count",
      label: "Key features",
      status: "pass",
      detail: `${features.length} features, within the ideal 3–6 range.`,
    });
  }

  add({
    id: "features-duplicate",
    label: "Duplicate features",
    status: featureDuplicates > 0 ? "warn" : "pass",
    detail:
      featureDuplicates > 0
        ? `${featureDuplicates} repeated feature${featureDuplicates === 1 ? "" : "s"}.`
        : "No repeated features.",
    ...(featureDuplicates > 0
      ? { suggestion: "Remove or merge duplicates so every bullet adds new information." }
      : {}),
  });

  // --- Keywords -------------------------------------------------------------
  const keywordDuplicates = duplicateCount(keywords);
  if (keywords.length === 0) {
    add({
      id: "keywords-count",
      label: "Keywords & tags",
      status: "fail",
      detail: "No keywords — search engines have nothing extra to match on.",
      suggestion: "Add 5–10 search terms buyers would type: synonyms, occasions, sizes.",
    });
  } else if (keywords.length < 5) {
    add({
      id: "keywords-count",
      label: "Keywords & tags",
      status: "warn",
      detail: `Only ${keywords.length} keyword${keywords.length === 1 ? "" : "s"} — aim for 5–10.`,
      suggestion: "Add terms for who it's for and where it's used, not just what it is.",
    });
  } else if (keywords.length > 10) {
    add({
      id: "keywords-count",
      label: "Keywords & tags",
      status: "warn",
      detail: `${keywords.length} keywords — past ~10 it reads as stuffing and adds little.`,
      suggestion: "Keep the 5–10 terms a real buyer would search first.",
    });
  } else {
    add({
      id: "keywords-count",
      label: "Keywords & tags",
      status: "pass",
      detail: `${keywords.length} keywords, within the ideal 5–10 range.`,
    });
  }

  add({
    id: "keywords-duplicate",
    label: "Duplicate keywords",
    status: keywordDuplicates > 0 ? "warn" : "pass",
    detail:
      keywordDuplicates > 0
        ? `${keywordDuplicates} repeated keyword${keywordDuplicates === 1 ? "" : "s"}.`
        : "No repeated keywords.",
    ...(keywordDuplicates > 0
      ? { suggestion: "Replace repeats with synonyms buyers might actually type." }
      : {}),
  });

  // --- Keyword relevance -----------------------------------------------------
  // Keywords earn their place by matching words buyers see in the title,
  // category, or features. (Count/duplicates are checked above.)
  const sourceTokens = new Set(
    [title, category, ...features]
      .join(" ")
      .toLowerCase()
      .match(/[a-z0-9]+/g)?.filter((word) => word.length >= 3) ?? [],
  );
  const relevantKeywords = keywords.filter((keyword) =>
    (keyword.toLowerCase().match(/[a-z0-9]+/g) ?? []).some((token) =>
      sourceTokens.has(token),
    ),
  );
  if (keywords.length === 0) {
    add({
      id: "keywords-relevance",
      label: "Keyword relevance",
      status: "warn",
      detail: "No keywords to assess for relevance.",
      suggestion: "Add title/category words buyers would search for.",
    });
  } else if (relevantKeywords.length / keywords.length < 0.6) {
    add({
      id: "keywords-relevance",
      label: "Keyword relevance",
      status: "warn",
      detail: `Only ${relevantKeywords.length} of ${keywords.length} keywords match your title, category, or features.`,
      suggestion: "Swap unrelated terms for words from your title and features.",
    });
  } else {
    add({
      id: "keywords-relevance",
      label: "Keyword relevance",
      status: "pass",
      detail: `${relevantKeywords.length} of ${keywords.length} keywords match the listing content.`,
    });
  }

  // --- Pricing ----------------------------------------------------------------
  add({
    id: "price-present",
    label: "Price",
    status: price ? "pass" : "fail",
    detail: price ? formatPrice(price) : "No price estimate yet.",
    ...(!price
      ? { suggestion: "Regenerate, or enter your own price — the note explains it is an estimate." }
      : {}),
  });

  // A mangled multi-number string (e.g. three amounts) is not a clean range:
  // only exactly one "number – number" pair passes; Fix replaces the rest.
  const isPriceRange = isCleanPriceRange(price);
  add({
    id: "price-range",
    label: "Price range",
    status: price && isPriceRange ? "pass" : "warn",
    detail: !price
      ? "No price to present as a range."
      : isPriceRange
        ? "Range estimate."
        : "Single-point price — a range is more honest for an estimate.",
    suggestion: price
      ? "Give a low–high range instead of one exact figure."
      : "Add a price range estimate (low–high), not a single exact figure.",
  });

  add({
    id: "price-note",
    label: "Pricing note",
    status: priceNote ? "pass" : "warn",
    detail: priceNote
      ? "Estimate is labelled with its limits."
      : "No pricing note — the estimate reads as firmer than it is.",
    ...(!priceNote
      ? { suggestion: "Note that it is an AI estimate and which facts are still unknown." }
      : {}),
  });

  // --- Specificity: hype and ungrounded condition claims -----------------------
  const copy = [title, shortDesc, detailedDesc, ...features]
    .join(" ")
    .toLowerCase();
  const hypeHits = phraseHits(copy, HYPE_PHRASES);
  add({
    id: "hype-phrases",
    label: "Specificity",
    status: hypeHits.length > 0 ? "warn" : "pass",
    detail:
      hypeHits.length > 0
        ? `Vague filler found: ${hypeHits.map((phrase) => `"${phrase}"`).join(", ")}.`
        : "No vague marketing filler detected.",
    ...(hypeHits.length > 0
      ? { suggestion: "Replace filler with a concrete visible fact buyers can verify." }
      : {}),
  });

  const conditionProvided = Boolean(details?.condition?.trim());
  const conditionHits = conditionProvided
    ? []
    : phraseHits(copy, CONDITION_PHRASES);
  add({
    id: "condition-claims",
    label: "Condition claims",
    status: conditionHits.length > 0 ? "warn" : "pass",
    detail:
      conditionHits.length > 0
        ? `Condition wording ("${conditionHits.join('", "')}") with no condition provided.`
        : "No ungrounded condition claims.",
    ...(conditionHits.length > 0
      ? {
          suggestion:
            "Only state condition you know. Add it under product details, or remove the claim.",
        }
      : {}),
  });

  // --- Condition stated --------------------------------------------------------
  // Buyers always ask "what condition?" — the listing should say, but only
  // with a condition the seller actually provided (see condition-claims).
  const CONDITION_WORDS = [
    "brand new",
    "like new",
    "new",
    "used",
    "fair",
    "good",
    "poor",
    "refurbished",
    "mint",
    "excellent",
    "working",
    "non-working",
    "for parts",
  ] as const;
  const conditionWord = CONDITION_WORDS.find((word) => copy.includes(word));
  add({
    id: "condition-stated",
    label: "Condition",
    status: conditionWord ? "pass" : "warn",
    detail: conditionWord
      ? `Condition stated ("${conditionWord}").`
      : "No condition stated anywhere in the listing.",
    ...(conditionWord
      ? {}
      : {
          suggestion: conditionProvided
            ? `Mention the condition you provided ("${details?.condition}") in the description.`
            : "If you know the condition, add it in Product details (step 2) — never guess it.",
        }),
  });

  // --- Key specs for the detected product type --------------------------------
  // Draft quality stays the score's core, but missing key specs for the
  // product type cost a small deduction each (-3). A spec counts as present
  // when it appears in the listing copy OR in the seller-provided details,
  // so filling the dropdowns (or editing copy) raises the score live.
  // Nothing is capped and nothing is invented — unknown stays unknown.
  const specRules: Partial<
    Record<
      ProductType,
      Array<{
        field: "processor" | "gpu" | "ram" | "storage" | "mrp" | "expiry" | "quantity" | "size" | "colour" | "dimensions" | "material";
        label: string;
        pattern: RegExp;
      }>
    >
  > = {
    electronics: [
      { field: "processor", label: "Processor", pattern: /\b(intel|amd|ryzen|core i\d|snapdragon|mediatek|processor|cpu)\b/i },
      { field: "ram", label: "RAM", pattern: /\d+\s*gb\s*(ram|memory)\b/i },
      { field: "storage", label: "Storage", pattern: /\d+\s*(gb|tb)\s*(ssd|hdd|nvme|storage)\b/i },
      { field: "gpu", label: "GPU", pattern: /\b(rtx|gtx|geforce|radeon|graphics|gpu)\b/i },
    ],
    retail: [
      { field: "mrp", label: "MRP", pattern: /(₹|rs\.?|inr|mrp)\s*[\d,]+/i },
      { field: "expiry", label: "Expiry", pattern: /\b(exp\.?|expiry|best before|expires)\b/i },
      { field: "quantity", label: "Quantity", pattern: /\b\d+\s*(g|gm|kg|ml|l|litres?|liters?|pcs|pieces|pack)\b/i },
    ],
    clothing: [
      { field: "size", label: "Size", pattern: /\b(xs|s|m|l|xl|xxl|size)\b/i },
      { field: "colour", label: "Colour", pattern: /\b(black|white|red|blue|green|yellow|orange|pink|purple|brown|grey|gray|silver|gold|navy|olive|maroon|beige|cream)\b/i },
    ],
    furniture: [
      { field: "dimensions", label: "Dimensions", pattern: /\b\d+\s*(cm|mm|m|inch|in)\b/i },
      { field: "material", label: "Material", pattern: /\b(wood|oak|teak|steel|metal|plastic|fabric|leather|glass)\b/i },
    ],
    home: [
      { field: "material", label: "Material", pattern: /\b(wood|oak|teak|steel|metal|plastic|fabric|leather|glass|ceramic)\b/i },
    ],
  };
  const specType: ProductType =
    details?.productType && details.productType !== "auto"
      ? details.productType
      : inferProductType(category);
  for (const rule of specRules[specType] ?? []) {
    const provided = clean(details?.[rule.field] ?? "");
    const present = Boolean(provided) || rule.pattern.test(copy);
    add({
      id: `spec-${rule.field}`,
      label: rule.label,
      status: present ? "pass" : "warn",
      points: 3,
      detail: present
        ? provided
          ? `${rule.label} provided: ${provided}.`
          : `${rule.label} mentioned in the listing.`
        : `No ${rule.label.toLowerCase()} in the listing or your details.`,
      ...(present
        ? {}
        : { suggestion: `Add ${rule.label}: +3` }),
    });
  }

  // --- Model name (electronics only) -----------------------------------------
  // A specific model/series ("G7", "iPhone 13") may only appear when it is
  // readable in the photos or seller-provided — the generation prompt now
  // forbids guessing one from shape. The frontend cannot re-read the photo,
  // so a model token in the copy counts as present; seller-provided details
  // model also counts. Neither present -> small deduction, never invented.
  if (specType === "electronics") {
    const modelPattern =
      /\b(?:[a-z]{1,3}\d{1,3}(?:\s(?:15|16|14|13))?|iphone\s*\d+|galaxy\s*[a-z]?\d*|series\s*\d+)\b/i;
    const modelHaystack = `${copy} ${listing.keywords.toLowerCase()}`;
    const modelInCopy = modelPattern.test(modelHaystack);
    add({
      id: "model-name",
      label: "Model name",
      status: detailModel || modelInCopy ? "pass" : "warn",
      points: 3,
      detail: detailModel
        ? `Model provided: ${detailModel}.`
        : modelInCopy
          ? "Model/series named in the listing."
          : "No model or series name in the listing or your details.",
      ...(detailModel || modelInCopy
        ? {}
        : { suggestion: "Add model name: +3" }),
    });
  }

  // --- Score --------------------------------------------------------------------
  let score = 100;
  for (const check of checks) {
    if (check.status === "fail") score -= check.points ?? FAIL_COST;
    else if (check.status === "warn") score -= check.points ?? WARN_COST;
  }
  score = Math.max(0, Math.min(100, score));

  const grade: HealthReport["grade"] =
    score >= 90
      ? "Excellent"
      : score >= 75
        ? "Good"
        : score >= 55
          ? "Fair"
          : "Needs work";

  const issues = checks
    .filter((check) => check.status !== "pass")
    .sort(
      (a, b) =>
        (a.status === "fail" ? 0 : 1) - (b.status === "fail" ? 0 : 1),
    );

  return { score, grade, checks, issues };
}
