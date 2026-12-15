import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CircleHelp,
  Copy,
  Download,
  FileText,
  Gauge,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { detailStatus, estimateBasis } from "../details";
import { evaluateListingHealth } from "../healthCheck";
import {
  formatPrice,
  normalizePriceRange,
  parsePriceNumbers,
} from "../price";
import {
  normalizeListingPrice,
  type CurrencyCode,
} from "../utils/currency";
import { DEMO_SAMPLES } from "../data/demoSamples";
import { AnimatePresence, motion } from "framer-motion";
import { LusionPillButton } from "./lusion/LusionUI";
import { EASE_OUT_EXPO, MOTION } from "../motion";
import { useCountUp } from "../useCountUp";
import type { ProductDetails, ProductListing } from "../types";
import { toast } from "./Toast";

interface ListingResultsProps {
  listing: ProductListing;
  imageSrcs: string[];
  sample?: boolean;
  /** Which demo sample is loaded — its per-rule rewrites drive "Fix this". */
  sampleKind?: "jacket" | "headphones";
  demo?: boolean;
  onExported?: () => void;
  detectedKey?: string | null;
  generatedAt: number;
  details?: ProductDetails;
  currency?: string;
  onCurrencyChange?: (currency: string) => void;
  uiVersion?: "frost" | "lusion";
}

function cleanList(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean);
}

function keywordList(keywords: string): string[] {
  return keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
}

type ExportPlatform = "generic" | "olx" | "facebook" | "ebay" | "vinted";

const EXPORT_PLATFORMS: Array<{ value: ExportPlatform; label: string }> = [
  { value: "generic", label: "Generic text" },
  { value: "olx", label: "OLX" },
  { value: "facebook", label: "Facebook Marketplace" },
  { value: "ebay", label: "eBay" },
  { value: "vinted", label: "Vinted" },
];

function hashtags(keywords: string): string[] {
  return keywordList(keywords).map((tag) => `#${tag.replace(/\s+/g, "")}`);
}

function buildPlatformExportText(
  listing: ProductListing,
  platform: Exclude<ExportPlatform, "generic">,
  features: string[],
): string {
  const lines: string[] = [];
  const priceText = formatPrice(listing.suggestedPrice);
  const title = listing.productName.trim() || "Untitled product";
  const body = [listing.shortDescription.trim(), listing.detailedDescription.trim()]
    .filter(Boolean)
    .join("\n\n");

  if (platform === "ebay") {
    lines.push(title, "");
    if (priceText) {
      lines.push(
        `Price: ${priceText} (AI estimate — confirm before publishing)`,
      );
    }
    if (listing.category.trim()) lines.push(`Category: ${listing.category.trim()}`);
    if (body) lines.push("", "Description", body);
    if (features.length) {
      lines.push("", "Item specifics");
      features.forEach((feature) => lines.push(`- ${feature}`));
    }
    if (listing.keywords.trim()) lines.push("", `Keywords: ${listing.keywords.trim()}`);
  } else if (platform === "vinted") {
    lines.push(title, "");
    if (listing.category.trim()) lines.push(`Category: ${listing.category.trim()}`, "");
    if (body) lines.push(body);
    if (features.length) {
      lines.push("", "Details:");
      features.forEach((feature) => lines.push(`• ${feature}`));
    }
    const tags = hashtags(listing.keywords);
    if (tags.length) lines.push("", tags.join(" "));
  } else if (platform === "facebook") {
    lines.push(title, "");
    if (priceText) {
      lines.push(`Price: ${priceText} (AI estimate)`);
    }
    if (listing.category.trim()) lines.push(`Category: ${listing.category.trim()}`);
    if (body) lines.push("", body);
    if (features.length) {
      lines.push("", "Features:");
      features.forEach((feature) => lines.push(`• ${feature}`));
    }
    if (listing.keywords.trim()) {
      lines.push("", `Tags: ${listing.keywords.trim()}`);
    }
  } else {
    // OLX: classifieds style — title first, price prominent, specs as bullets.
    lines.push(title, "");
    if (priceText) {
      lines.push(
        `Price: ${priceText} (AI estimate — negotiable, seller to confirm)`,
      );
    }
    if (listing.category.trim()) lines.push(`Category: ${listing.category.trim()}`);
    if (body) lines.push("", body);
    if (features.length) {
      lines.push("", "Details:");
      features.forEach((feature) => lines.push(`• ${feature}`));
    }
    if (listing.keywords.trim()) {
      lines.push("", `Keywords: ${listing.keywords.trim()}`);
    }
  }

  if (listing.suggestedPriceNote.trim()) {
    lines.push("", `Note: ${listing.suggestedPriceNote.trim()}`);
  }
  return lines.join("\n");
}

function buildExportText(
  listing: ProductListing,
  platform: ExportPlatform = "generic",
): string {
  const lines: string[] = [];
  const features = cleanList(listing.keyFeatures);

  if (platform !== "generic") {
    return buildPlatformExportText(listing, platform, features);
  }

  lines.push("=".repeat(50));
  lines.push("PRODUCT LISTING");
  lines.push("=".repeat(50));
  lines.push("");

  if (listing.productName) {
    lines.push(`Title: ${listing.productName}`);
    lines.push("");
  }
  if (listing.shortDescription) {
    lines.push(`Short Description: ${listing.shortDescription}`);
    lines.push("");
  }
  if (listing.detailedDescription) {
    lines.push("Description:");
    lines.push("-".repeat(40));
    lines.push(listing.detailedDescription);
    lines.push("");
  }
  if (listing.category) {
    lines.push(`Category: ${listing.category}`);
    lines.push("");
  }
  if (features.length) {
    lines.push("Key Features:");
    features.forEach((feature) => lines.push(`  • ${feature}`));
    lines.push("");
  }
  if (listing.keywords) {
    lines.push(`Tags / Keywords: ${listing.keywords}`);
    lines.push("");
  }
  if (listing.suggestedPrice) {
    lines.push(
      `Suggested Price (AI estimate): ${formatPrice(listing.suggestedPrice)}`,
    );
    lines.push("");
  }
  if (listing.suggestedPriceNote) {
    lines.push(`Note: ${listing.suggestedPriceNote}`);
    lines.push("");
  }

  lines.push("=".repeat(50));
  return lines.join("\n");
}

function copyWithFallback(text: string): boolean {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

/** Health checks that have a safe one-click fix (uses only existing data). */
const FIXABLE_CHECKS = new Set([
  "title-present",
  "title-specificity",
  "short-description",
  "detailed-description",
  "condition-stated",
  "features-count",
  "features-duplicate",
  "keywords-count",
  "keywords-relevance",
  "keywords-duplicate",
  "price-range",
  "price-note",
]);

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "product-listing"
  );
}

function EditorSection({
  index,
  title,
  sub,
  children,
}: {
  index: string;
  title: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <section className="edit-section">
      <div className="edit-section-head">
        <span className="edit-section-num" aria-hidden>
          {index}
        </span>
        <div>
          <h3 className="edit-section-title">{title}</h3>
          <p className="edit-section-sub">{sub}</p>
        </div>
      </div>
      <div className="edit-section-body">{children}</div>
    </section>
  );
}

export function ListingResults({
  listing,
  imageSrcs,
  sample,
  sampleKind,
  demo,
  onExported,
  detectedKey,
  generatedAt,
  details,
  currency = "INR",
  onCurrencyChange,
  uiVersion = "frost",
}: ListingResultsProps) {
  // INR is enforced unless the user explicitly toggles to USD.
  const currencyCode: CurrencyCode = currency === "USD" ? "USD" : "INR";
  const [draft, setDraft] = useState<ProductListing>(() => ({
    ...listing,
    suggestedPrice: /\d/.test(listing.suggestedPrice)
      ? normalizeListingPrice(listing.suggestedPrice, currencyCode)
          .displayRange
      : listing.suggestedPrice,
    keyFeatures: [...listing.keyFeatures],
  }));
  const [tagInput, setTagInput] = useState("");
  const [previewIndex, setPreviewIndex] = useState(0);
  const [exportPlatform, setExportPlatform] =
    useState<ExportPlatform>("generic");
  const [extensionReady, setExtensionReady] = useState(false);

  useEffect(() => {
    // The extension bridge answers a postMessage ping (no DOM writes or
    // inline scripts, which this app's CSP blocks). One retry covers the
    // bridge loading after the app.
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: unknown } | null;
      if (data?.type === "PIXLIST_AUTOFILL_READY") {
        setExtensionReady(true);
      }
    };
    window.addEventListener("message", onMessage);
    window.postMessage(
      { type: "PIXLIST_PING_AUTOFILL" },
      window.location.origin,
    );
    const retry = window.setTimeout(() => {
      window.postMessage(
        { type: "PIXLIST_PING_AUTOFILL" },
        window.location.origin,
      );
    }, 800);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(retry);
    };
  }, []);
  // Demo-sample "Fix this" feedback: cobalt pulse on rewritten fields
  // (1.2s) + a badge beside the score so the copy jump is obvious.
  const [rewritePulse, setRewritePulse] = useState(false);
  const [showRewriteBadge, setShowRewriteBadge] = useState(false);
  useEffect(() => {
    if (!rewritePulse) return;
    const t = window.setTimeout(() => setRewritePulse(false), 1200);
    return () => window.clearTimeout(t);
  }, [rewritePulse]);

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const summaryTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      if (summaryTimer.current) window.clearTimeout(summaryTimer.current);
    },
    [],
  );

  const copy = useCallback((text: string, label: string) => {
    if (!text.trim()) {
      toast(`No ${label.toLowerCase()} to copy`, "info");
      return;
    }

    const markCopied = () => {
      setCopiedField(label);
      toast(`${label} copied`);
      if (label === "Full listing") onExported?.();
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedField(null), 1500);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(markCopied)
        .catch(() => {
          if (copyWithFallback(text)) markCopied();
          else toast("Could not copy to the clipboard", "error");
        });
      return;
    }

    if (copyWithFallback(text)) markCopied();
    else toast("Could not copy to the clipboard", "error");
  }, [onExported]);

  // Lusion one-click summary: Title + Price + Condition + Description.
  const copySummary = useCallback(() => {
    const condition = details?.condition?.trim();
    const description = draft.detailedDescription || draft.shortDescription;
    const text = [
      draft.productName ? `Title: ${draft.productName}` : "",
      draft.suggestedPrice
        ? `Price: ${formatPrice(draft.suggestedPrice) || draft.suggestedPrice}`
        : "",
      condition ? `Condition: ${condition}` : "",
      description ? `Description: ${description}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    if (!text.trim()) {
      toast("No listing details to copy", "info");
      return;
    }
    const markCopied = () => {
      setSummaryCopied(true);
      onExported?.();
      if (summaryTimer.current) window.clearTimeout(summaryTimer.current);
      summaryTimer.current = window.setTimeout(
        () => setSummaryCopied(false),
        2000,
      );
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(markCopied)
        .catch(() => {
          if (copyWithFallback(text)) markCopied();
          else toast("Could not copy to the clipboard", "error");
        });
      return;
    }
    if (copyWithFallback(text)) markCopied();
    else toast("Could not copy to the clipboard", "error");
  }, [details, draft, onExported]);

  const update = useCallback(
    <K extends keyof ProductListing>(key: K, value: ProductListing[K]) => {
      setDraft((previous) => ({ ...previous, [key]: value }));
    },
    [],
  );

  const addFeature = useCallback(() => {
    setDraft((previous) => ({
      ...previous,
      keyFeatures: [...previous.keyFeatures, ""],
    }));
  }, []);

  const updateFeature = useCallback((index: number, value: string) => {
    setDraft((previous) => ({
      ...previous,
      keyFeatures: previous.keyFeatures.map((feature, featureIndex) =>
        featureIndex === index ? value : feature,
      ),
    }));
  }, []);

  const removeFeature = useCallback((index: number) => {
    setDraft((previous) => ({
      ...previous,
      keyFeatures: previous.keyFeatures.filter(
        (_, featureIndex) => featureIndex !== index,
      ),
    }));
  }, []);

  const addTags = useCallback((raw: string) => {
    const incoming = raw
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (!incoming.length) return;

    setDraft((previous) => {
      const existing = keywordList(previous.keywords);
      const seen = new Set(existing.map((tag) => tag.toLowerCase()));
      const merged = [...existing];
      incoming.forEach((tag) => {
        if (!seen.has(tag.toLowerCase())) {
          seen.add(tag.toLowerCase());
          merged.push(tag);
        }
      });
      return { ...previous, keywords: merged.join(", ") };
    });
    setTagInput("");
  }, []);

  const removeTag = useCallback((tag: string) => {
    setDraft((previous) => ({
      ...previous,
      keywords: keywordList(previous.keywords)
        .filter((keyword) => keyword !== tag)
        .join(", "),
    }));
  }, []);

  const previewSrc =
    imageSrcs[
      Math.min(previewIndex, Math.max(0, imageSrcs.length - 1))
    ] ?? null;
  const features = cleanList(draft.keyFeatures);
  const tags = keywordList(draft.keywords);
  const exportText = useMemo(
    () => buildExportText(draft, exportPlatform),
    [draft, exportPlatform],
  );

  // Honest pricing context: what the estimate is grounded in, and what is
  // still unknown. This never implies a live market lookup.
  const basis = useMemo(
    () => detailStatus(details, listing.category),
    [details, listing.category],
  );
  const basisInfo = useMemo(() => estimateBasis(basis), [basis]);

  const originalDraft = useMemo<ProductListing>(
    () => ({
      ...listing,
      suggestedPrice: formatPrice(listing.suggestedPrice),
      keyFeatures: [...listing.keyFeatures],
    }),
    [listing],
  );
  const isEdited = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(originalDraft),
    [draft, originalDraft],
  );

  const incompleteFields = useMemo(() => {
    const missing: string[] = [];
    if (!draft.productName.trim()) missing.push("title");
    if (!draft.category.trim()) missing.push("category");
    if (!draft.detailedDescription.trim()) missing.push("description");
    if (!draft.suggestedPrice.trim()) missing.push("price");
    return missing;
  }, [draft]);

  const health = useMemo(
    () => evaluateListingHealth(draft, details),
    [draft, details],
  );

  // Price count-up: numbers tick toward the estimate (range keeps its
  // min/max ratio while animating); settles on the formatted price.
  const priceNumbers = parsePriceNumbers(draft.suggestedPrice);
  const priceMax = priceNumbers.length ? Math.max(...priceNumbers) : 0;
  const animatedPriceMax = useCountUp(priceMax, MOTION.countUp, 0);
  const displayPrice = (() => {
    const formatted = /\d/.test(draft.suggestedPrice)
      ? normalizeListingPrice(draft.suggestedPrice, currencyCode).displayRange
      : draft.suggestedPrice;
    if (!formatted || priceMax === 0 || animatedPriceMax === priceMax)
      return formatted;
    const symbol = currencyCode === "INR" ? "₹" : "$";
    const suffix = currencyCode === "INR" ? " INR" : " USD";
    const locale = currencyCode === "INR" ? "en-IN" : "en-US";
    const fmt = (value: number) =>
      Math.round(value).toLocaleString(locale);
    if (priceNumbers.length >= 2) {
      const ratio = Math.min(...priceNumbers) / priceMax;
      return `${symbol}${fmt(animatedPriceMax * ratio)} – ${symbol}${fmt(animatedPriceMax)}${suffix}`;
    }
    return `${symbol}${fmt(animatedPriceMax)}${suffix}`;
  })();
  // Animated score meter: count between values over MOTION.countUp
  // (replays on every edit-driven change, lands exactly on the true
  // score). Reduced motion jumps straight to the value.
  const [displayScore, setDisplayScore] = useState(0);
  const prevScoreRef = useRef(0);
  useEffect(() => {
    const from = prevScoreRef.current;
    const to = health.score;
    if (from === to) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayScore(to);
      prevScoreRef.current = to;
      return;
    }
    const startedAt = performance.now();
    const duration = MOTION.countUp;
    // Timer-driven (not rAF) so the count still converges in background or
    // occluded windows where animation frames are paused.
    const interval = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - startedAt) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(from + (to - from) * eased));
      if (p >= 1) {
        window.clearInterval(interval);
        prevScoreRef.current = to;
      }
    }, 16);
    return () => window.clearInterval(interval);
  }, [health.score]);

  const healthTone =
    health.score >= 75 ? "good" : health.score >= 55 ? "warn" : "bad";

  const resetDraft = useCallback(() => {
    setDraft(originalDraft);
    setTagInput("");
    toast("Reverted to the AI draft", "info");
  }, [originalDraft]);

  // Hand the current draft (+ up to 3 photos, ~3 MB cap) to the Pixlist
  // Autofill browser extension, if installed. It fills OLX/Facebook forms
  // for the seller to review and submit themselves — Pixlist never posts.
  const sendToAutofill = useCallback(async () => {
    try {
      const photos: Array<{
        name: string;
        type: string;
        dataBase64: string;
      }> = [];
      let totalBytes = 0;
      for (const [index, src] of imageSrcs.slice(0, 3).entries()) {
        const blob = await (await fetch(src)).blob();
        if (totalBytes + blob.size > 3 * 1024 * 1024) break;
        totalBytes += blob.size;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = "";
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        photos.push({
          name: `photo-${index + 1}.jpg`,
          type: blob.type || "image/jpeg",
          dataBase64: btoa(binary),
        });
      }
      // Autofill always speaks INR: display range + plain numeric midpoint
      // (e.g. "₹4,200 – ₹5,200" + 4700) — never a raw USD number.
      const normalizedPrice = /\d/.test(draft.suggestedPrice)
        ? normalizeListingPrice(draft.suggestedPrice, "INR")
        : null;
      window.postMessage(
        {
          type: "PIXLIST_SEND_LISTING",
          platform: exportPlatform === "generic" ? "olx" : exportPlatform,
          detectedKey: detectedKey || "",
          uiVersion,
          listing: {
            ...draft,
            suggestedPrice: normalizedPrice
              ? normalizedPrice.displayRange
              : draft.suggestedPrice,
            numericPrice: normalizedPrice ? normalizedPrice.numericMidpoint : 0,
            currency: "INR",
          },
          brand: details?.brand?.trim() || "",
          photos,
        },
        window.location.origin,
      );
      toast("Sent to Pixlist Autofill — open OLX/Facebook and click Fill");
    } catch {
      toast("Could not prepare photos for autofill", "error");
    }
  }, [draft, exportPlatform, imageSrcs, uiVersion]);

  // One-click fixes for common Health Check issues. Every fix only
  // rearranges information already in the draft/details — it never invents
  // facts (condition fixes require a seller-provided condition).
  const applyFix = useCallback(
    (checkId: string) => {
      const unique = (items: string[]) => {
        const seen = new Set<string>();
        return items.filter((item) => {
          const key = item.trim().toLowerCase();
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      };
      const appendSentence = (text: string, addition: string) => {
        const base = text.trim();
        const tail = addition.trim();
        if (!tail || base.toLowerCase().includes(tail.toLowerCase()))
          return base;
        return base
          ? `${base}${/[.!?]$/.test(base) ? " " : ". "}${tail}`
          : tail;
      };

      // Demo samples: "Fix this" applies the sample's own rewrite for this
      // rule (live copy rewrite — judges watch weak sentences become
      // polished marketplace copy), with price forced through the unified
      // INR formatter. Checks without a sample rewrite (condition-stated)
      // fall through to the generic fix below.
      if (sampleKind) {
        const fixes = DEMO_SAMPLES[sampleKind].fixes;
        let sampleApplied = false;
        if (
          (checkId === "title-present" || checkId === "title-specificity") &&
          fixes.title
        ) {
          update("productName", fixes.title);
          sampleApplied = true;
        } else if (checkId === "short-description" && fixes.shortDescription) {
          update("shortDescription", fixes.shortDescription);
          sampleApplied = true;
        } else if (
          checkId === "detailed-description" &&
          fixes.fullDescription
        ) {
          update("detailedDescription", fixes.fullDescription);
          sampleApplied = true;
        } else if (
          (checkId === "features-count" ||
            checkId === "features-duplicate") &&
          fixes.keyFeatures
        ) {
          update("keyFeatures", fixes.keyFeatures);
          sampleApplied = true;
        } else if (
          (checkId === "keywords-count" ||
            checkId === "keywords-relevance" ||
            checkId === "keywords-duplicate") &&
          fixes.tags
        ) {
          update("keywords", fixes.tags.join(", "));
          sampleApplied = true;
        } else if (checkId === "price-range" && fixes.price) {
          update(
            "suggestedPrice",
            normalizeListingPrice(fixes.price, currencyCode).displayRange,
          );
          sampleApplied = true;
        } else if (checkId === "price-note" && fixes.pricingNote) {
          update("suggestedPriceNote", fixes.pricingNote);
          sampleApplied = true;
        }
        if (sampleApplied) {
          setRewritePulse(true);
          setShowRewriteBadge(true);
          return;
        }
      }

      switch (checkId) {
        case "title-present":
        case "title-specificity": {
          const parts = unique([
            details?.brand ?? "",
            details?.model ?? "",
            details?.colour ?? "",
            draft.category,
            details?.size?.trim() ? `Size ${details.size.trim()}` : "",
            ...draft.keyFeatures
              .map((f) => f.trim().split(/\s+/).slice(0, 3).join(" "))
              .filter(Boolean),
            draft.productName,
          ]);
          let nextTitle = parts.join(" ").replace(/\s+/g, " ").trim();
          if (nextTitle.length > 110)
            nextTitle = nextTitle.slice(0, 110).trim();
          if (nextTitle && nextTitle !== draft.productName)
            update("productName", nextTitle);
          break;
        }
        case "short-description": {
          const addition = features.length
            ? `Featuring ${features[0]}.`
            : draft.category.trim()
              ? `Listed in the ${draft.category.trim()} category.`
              : "";
          if (addition)
            update(
              "shortDescription",
              appendSentence(draft.shortDescription, addition),
            );
          break;
        }
        case "detailed-description": {
          let next = draft.detailedDescription.trim();
          if (features.length)
            next = appendSentence(next, `Key points: ${features.join(", ")}.`);
          const cond = details?.condition?.trim() ?? "";
          if (cond && !next.toLowerCase().includes(cond.toLowerCase()))
            next = appendSentence(next, `Condition: ${cond}.`);
          if (!next && draft.shortDescription.trim())
            next = draft.shortDescription.trim();
          if (next && next !== draft.detailedDescription)
            update("detailedDescription", next);
          break;
        }
        case "condition-stated": {
          const cond = details?.condition?.trim() ?? "";
          if (cond)
            update(
              "detailedDescription",
              appendSentence(
                draft.detailedDescription,
                `Condition: ${cond}.`,
              ),
            );
          break;
        }
        case "features-count": {
          const candidates = unique([
            details?.brand?.trim() ? `Brand: ${details.brand.trim()}` : "",
            details?.model?.trim() ? `Model: ${details.model.trim()}` : "",
            details?.colour?.trim() ? `Colour: ${details.colour.trim()}` : "",
            details?.size?.trim() ? `Size: ${details.size.trim()}` : "",
            draft.category.trim() ? `${draft.category.trim()} item` : "",
          ]);
          const existing = new Set(
            features.map((f) => f.toLowerCase()),
          );
          const merged = [
            ...features,
            ...candidates.filter((c) => !existing.has(c.toLowerCase())),
          ];
          if (merged.length > features.length)
            update("keyFeatures", merged.slice(0, 6));
          break;
        }
        case "features-duplicate": {
          update("keyFeatures", unique(features));
          break;
        }
        case "keywords-count":
        case "keywords-relevance":
        case "keywords-duplicate": {
          const wordsFrom = (text: string) =>
            text.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => w.length >= 3) ??
            [];
          const pool = unique([
            ...wordsFrom(draft.productName),
            ...wordsFrom(draft.category),
            details?.colour?.trim().toLowerCase() ?? "",
            details?.size?.trim()
              ? `size ${details.size.trim().toLowerCase()}`
              : "",
            ...wordsFrom(features.join(" ")),
          ]);
          if (pool.length)
            update("keywords", pool.slice(0, 8).join(", "));
          break;
        }
        case "price-range": {
          // Replace the whole value with ONE clean range (e.g.
          // "₹35,000 – ₹43,750 INR") — never splice into the old string.
          const next = normalizePriceRange(draft.suggestedPrice);
          if (next && next !== draft.suggestedPrice)
            update("suggestedPrice", next);
          break;
        }
        case "price-note": {
          update(
            "suggestedPriceNote",
            "AI estimate based on the photos and details provided; adjust for your market, condition, fees and exact specifications.",
          );
          break;
        }
        default:
          break;
      }
    },
    [draft, details, features, update, sampleKind, currencyCode],
  );

  const download = useCallback(() => {
    try {
      const blob = new Blob([exportText], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${slugify(draft.productName)}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      onExported?.();
      toast("Listing downloaded as .txt");
    } catch {
      toast("Could not download the listing", "error");
    }
  }, [draft.productName, exportText, onExported]);

  const generatedLabel = new Date(generatedAt).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });

  const CopyFieldButton = ({
    value,
    label,
  }: {
    value: string;
    label: string;
  }) => (
    <button
      type="button"
      className={`copy-btn${copiedField === label ? " is-copied" : ""}`}
      onClick={() => copy(value, label)}
      disabled={!value.trim()}
      aria-label={`Copy ${label.toLowerCase()}`}
    >
      {copiedField === label ? (
        <Check size={10} strokeWidth={2.6} aria-hidden />
      ) : (
        <Copy size={10} strokeWidth={2} aria-hidden />
      )}
      {copiedField === label ? "Copied" : "Copy"}
    </button>
  );

  const shownTags = tags.slice(0, 12);
  const hiddenTagCount = tags.length - shownTags.length;

  return (
    <section id="listing-editor" className="listing-section">
      <div className="section-head">
        <div>
          <h2 className="section-title">Refine before you publish.</h2>
          <p className="section-sub">
            Every field is editable. The preview on the left updates as you
            type.
          </p>
        </div>
        <div className="section-side">
          <span className="chip chip-accent">
            <Sparkles size={9} strokeWidth={2.2} aria-hidden />
            {demo
              ? "Saved example"
              : sample
                ? "Sample weak listing"
                : "AI draft"}
          </span>
          <span className="chip">Generated {generatedLabel}</span>
        </div>
      </div>

      {incompleteFields.length > 0 && (
        <div className="alert alert-warning editor-incomplete" role="status">
          <AlertTriangle
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">
            <div className="alert-title">Some listing fields are empty</div>
            <p>
              Missing {incompleteFields.join(", ")}. Fill them in below, or
              regenerate the listing if Gemini returned an incomplete draft.
            </p>
          </div>
        </div>
      )}

      <div className="health-panel" aria-label="Listing health check">
        <div className="health-head">
          <div className="health-title-wrap">
            <span className="health-title">
              <Gauge size={14} strokeWidth={2} aria-hidden />
              Listing Health Check
            </span>
            <span className="health-sub">
              Scores this draft's completeness and copy quality — seller
              details you haven't provided don't lower it (see Pricing basis
              below for what's still missing).
            </span>
          </div>
          <span className="health-score-wrap">
            <span className={`chip health-grade is-${healthTone}`}>
              {health.grade}
            </span>
            <span className="health-score health-score-pop" key={health.score}>
              {displayScore}
              <span className="health-score-max">/100</span>
            </span>
            {showRewriteBadge && (
              <span className="chip health-rewrite-badge">
                Rewrote title &amp; buyer details
              </span>
            )}
          </span>
        </div>

        <div
          className="health-bar"
          role="progressbar"
          aria-valuenow={health.score}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Listing health score ${health.score} out of 100`}
        >
          <span
            className={`health-bar-fill is-${healthTone}`}
            style={{ transform: `scaleX(${displayScore / 100})` }}
          />
        </div>

        {health.issues.length === 0 ? (
          <p className="health-ok">
            <Check size={14} strokeWidth={2.4} aria-hidden />
            All checks pass — complete, specific, and ready to export.
          </p>
        ) : (
          <>
            <ul className="health-list">
              <AnimatePresence initial={false}>
              {health.issues.slice(0, 3).map((item) => (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{
                    opacity: 0,
                    x: 24,
                    height: 0,
                    paddingTop: 0,
                    paddingBottom: 0,
                  }}
                  transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                  className={`health-item is-${item.status}`}
                >
                  {item.status === "fail" ? (
                    <AlertTriangle size={14} strokeWidth={2} aria-hidden />
                  ) : (
                    <CircleHelp size={14} strokeWidth={2} aria-hidden />
                  )}
                  <span className="health-item-body">
                    <span className="health-item-label">{item.label}</span>
                    <span className="health-item-detail">
                      {item.detail}
                      {item.suggestion ? ` ${item.suggestion}` : ""}
                    </span>
                  </span>
                  {FIXABLE_CHECKS.has(item.id) &&
                    (item.id !== "condition-stated" ||
                      Boolean(details?.condition?.trim())) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm health-fix-btn"
                        onClick={() => applyFix(item.id)}
                      >
                        Fix this
                      </button>
                    )}
                  <motion.span
                    className="health-exit-check"
                    initial={false}
                    animate={{ opacity: 0 }}
                    exit={{ opacity: 1 }}
                    aria-hidden="true"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <motion.path
                        d="M4 12.5l5 5L20 6.5"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        exit={{ pathLength: 1 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                      />
                    </svg>
                  </motion.span>
                </motion.li>
              ))}
              </AnimatePresence>
            </ul>
            <details className="health-all">
              <summary>All {health.checks.length} rules</summary>
              <ul className="health-list health-all-list">
                {health.checks.map((item) => (
                  <li
                    key={item.id}
                    className={`health-item is-${item.status}`}
                  >
                    {item.status === "pass" ? (
                      <Check size={13} strokeWidth={2.4} aria-hidden />
                    ) : item.status === "fail" ? (
                      <AlertTriangle size={13} strokeWidth={2} aria-hidden />
                    ) : (
                      <CircleHelp size={13} strokeWidth={2} aria-hidden />
                    )}
                    <span className="health-item-body">
                      <span className="health-item-label">{item.label}</span>
                      <span className="health-item-detail">{item.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}
      </div>

      <div className="listing-grid">
        <article className="preview-card" aria-label="Live listing preview">
          <div className="preview-media">
            {previewSrc ? (
              <img src={previewSrc} alt="Product being listed" />
            ) : (
              <div className="preview-media-empty">
                <ImageIcon size={20} strokeWidth={1.5} aria-hidden />
                Product photo
              </div>
            )}
            <span className="preview-media-badge">Live preview</span>
          </div>

          {imageSrcs.length > 1 && (
            <div className="preview-thumbs" aria-label="Listing photos">
              {imageSrcs.map((src, index) => (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  className={`preview-thumb${index === Math.min(previewIndex, imageSrcs.length - 1) ? " is-active" : ""}`}
                  onClick={() => setPreviewIndex(index)}
                  aria-label={`View photo ${index + 1}`}
                  aria-pressed={
                    index === Math.min(previewIndex, imageSrcs.length - 1)
                  }
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}

          <div className="preview-body">
            <span
              className={`preview-category${
                draft.category ? "" : " is-empty"
              }`}
            >
              {draft.category || "Uncategorised"}
            </span>

            <h3
              className={`preview-title${draft.productName ? "" : " is-empty"}`}
            >
              {draft.productName || "Untitled product"}
            </h3>

                <div className="preview-price-row">
              <div>
                <div className="preview-price-label">
                  AI price estimate · {currency}
                </div>
                <div
                  key={`price-${generatedAt}`}
                  className={`preview-price${
                    draft.suggestedPrice ? "" : " is-empty"
                  }`}
                >
                  {displayPrice || "Price pending"}
                </div>
                <p className="preview-price-hint">
                  Estimate only · not live market data
                </p>
              </div>
              <span className="preview-stock">
                <Sparkles size={8} strokeWidth={2.4} aria-hidden />
                Draft
              </span>
            </div>

            <p
              className={`preview-desc${
                draft.shortDescription || draft.detailedDescription
                  ? ""
                  : " is-empty"
              }`}
            >
              {draft.shortDescription ||
                draft.detailedDescription ||
                "Your product description will appear here."}
            </p>

            {features.length > 0 && (
              <ul className="preview-features">
                {features.map((feature, index) => (
                  <li className="preview-feature" key={`${feature}-${index}`}>
                    <span className="preview-feature-dot" aria-hidden />
                    {feature}
                  </li>
                ))}
              </ul>
            )}

            {(shownTags.length > 0 || hiddenTagCount > 0) && (
              <div className="preview-tags">
                {shownTags.map((tag) => (
                  <span className="preview-tag" key={tag}>
                    {tag}
                  </span>
                ))}
                {hiddenTagCount > 0 && (
                  <span className="preview-tag">+{hiddenTagCount} more</span>
                )}
              </div>
            )}
          </div>

          <div className="preview-foot">
            <span>Live preview</span>
            <span>Updates as you type</span>
          </div>
        </article>

        <div className="editor-card">
          <div className="editor-head">
            <div className="editor-head-left">
              <FileText size={13} strokeWidth={2} aria-hidden />
              <span className="editor-head-title">Listing editor</span>
            </div>
            <div className="editor-head-right">
              {isEdited && (
                <span className="chip chip-accent editor-edited-chip">
                  Edited
                </span>
              )}
              <span className="editor-head-meta">
                Changes stay in this browser session
              </span>
              {isEdited && (
                <button
                  type="button"
                  className="link-btn editor-reset"
                  onClick={resetDraft}
                >
                  <RotateCcw size={10} strokeWidth={2} aria-hidden />
                  Reset edits
                </button>
              )}
            </div>
          </div>

          <div className="editor-body">
            <EditorSection
              index="01"
              title="Basic product information"
              sub="The title and category shoppers see first."
            >
              <div className="edit-field">
                <div className="field-head">
                  <label className="field-label" htmlFor="listing-title">
                    Product title
                    <span className="field-label-hint">Top of the listing</span>
                  </label>
                  <CopyFieldButton value={draft.productName} label="Title" />
                </div>
                <textarea
                  id="listing-title"
                  className={`input input-title${rewritePulse ? " fix-pulse" : ""}`}
                  rows={2}
                  value={draft.productName}
                  onChange={(event) =>
                    update("productName", event.target.value)
                  }
                  placeholder="A clear, descriptive product name"
                />
              </div>

              <div className="edit-field">
                <div className="field-head">
                  <label className="field-label" htmlFor="listing-category">
                    Category
                  </label>
                  <CopyFieldButton value={draft.category} label="Category" />
                </div>
                <input
                  id="listing-category"
                  className="input"
                  type="text"
                  value={draft.category}
                  onChange={(event) => update("category", event.target.value)}
                  placeholder="e.g. Home & Kitchen"
                />
              </div>
            </EditorSection>

            <EditorSection
              index="02"
              title="Description & marketing copy"
              sub="A short summary for search results and the full listing body."
            >
              <div className="edit-field">
                <div className="field-head">
                  <label
                    className="field-label"
                    htmlFor="listing-short-description"
                  >
                    Short description
                    <span className="field-label-hint">Search result copy</span>
                  </label>
                  <CopyFieldButton
                    value={draft.shortDescription}
                    label="Short description"
                  />
                </div>
                <textarea
                  id="listing-short-description"
                  className="input"
                  rows={2}
                  value={draft.shortDescription}
                  onChange={(event) =>
                    update("shortDescription", event.target.value)
                  }
                  placeholder="One or two sentences that summarise the product"
                />
              </div>

              <div className="edit-field">
                <div className="field-head">
                  <label
                    className="field-label"
                    htmlFor="listing-description"
                  >
                    Full description
                    <span className="field-label-hint">Main listing body</span>
                  </label>
                  <CopyFieldButton
                    value={draft.detailedDescription}
                    label="Description"
                  />
                </div>
                <textarea
                  id="listing-description"
                  className={`input${rewritePulse ? " fix-pulse" : ""}`}
                  rows={6}
                  value={draft.detailedDescription}
                  onChange={(event) =>
                    update("detailedDescription", event.target.value)
                  }
                  placeholder="A polished description of the product"
                />
              </div>
            </EditorSection>

            <EditorSection
              index="03"
              title="Features & specifications"
              sub="The concrete details buyers compare before they commit."
            >
              <div className="edit-field">
                <div className="field-head">
                  <span className="field-label">
                    Key features
                    <span className="field-label-hint">
                      {features.length} included
                    </span>
                  </span>
                  <CopyFieldButton
                    value={features.map((feature) => `• ${feature}`).join("\n")}
                    label="Features"
                  />
                </div>

                <div className="feature-list">
                  {draft.keyFeatures.map((feature, index) => (
                    <div className="feature-row" key={index}>
                      <span className="feature-index" aria-hidden>
                        {index + 1}
                      </span>
                      <input
                        className="input"
                        type="text"
                        value={feature}
                        onChange={(event) =>
                          updateFeature(index, event.target.value)
                        }
                        placeholder="Describe a visible feature"
                        aria-label={`Feature ${index + 1}`}
                      />
                      <button
                        type="button"
                        className="remove-btn"
                        onClick={() => removeFeature(index)}
                        aria-label={`Remove feature ${index + 1}`}
                        title="Remove feature"
                      >
                        <X size={12} strokeWidth={2} />
                      </button>
                    </div>
                  ))}
                </div>

                <button type="button" className="add-btn" onClick={addFeature}>
                  <Plus size={11} strokeWidth={2.2} />
                  Add feature
                </button>
              </div>
            </EditorSection>

            <EditorSection
              index="04"
              title="Search tags & keywords"
              sub="Help the right buyers find this listing in search."
            >
              <div className="edit-field">
                <div className="field-head">
                  <span className="field-label">
                    <Tag size={10} strokeWidth={2} aria-hidden />
                    Tags &amp; keywords
                    <span className="field-label-hint">
                      {tags.length} added
                    </span>
                  </span>
                  <CopyFieldButton value={draft.keywords} label="Keywords" />
                </div>

                <div className="tag-editor">
                  {tags.map((tag) => (
                    <span className="tag-chip" key={tag}>
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        aria-label={`Remove tag ${tag}`}
                        title={`Remove ${tag}`}
                      >
                        <X size={9} strokeWidth={2.4} />
                      </button>
                    </span>
                  ))}
                  <input
                    className="tag-input"
                    type="text"
                    value={tagInput}
                    onChange={(event) => setTagInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === ",") {
                        event.preventDefault();
                        addTags(tagInput);
                      } else if (
                        event.key === "Backspace" &&
                        !tagInput &&
                        tags.length
                      ) {
                        removeTag(tags[tags.length - 1]);
                      }
                    }}
                    onBlur={() => addTags(tagInput)}
                    placeholder={
                      tags.length
                        ? "Add another tag…"
                        : "Add a tag and press Enter"
                    }
                    aria-label="Add a tag"
                  />
                </div>
              </div>
            </EditorSection>

            <EditorSection
              index="05"
              title="Pricing estimate"
              sub="A starting point you control — edit it to fit your market."
            >
              <div className="price-callout">
                <span className="price-callout-icon" aria-hidden>
                  <Sparkles size={14} strokeWidth={2} />
                </span>
                <div>
                  <div className="price-callout-title">
                    AI-generated estimate
                  </div>
                  <p className="price-callout-text">
                    Based on the photo and any details you provided, priced in{" "}
                    {currency}. Pixlist does not check live marketplace prices,
                    so treat this as a starting point and adjust it for
                    condition, demand and platform fees.
                  </p>
                </div>
              </div>

              {onCurrencyChange && (
                <div className="currency-row">
                  <label htmlFor="listing-currency">Currency</label>
                  <select
                    id="listing-currency"
                    className="input currency-select"
                    value={currency}
                    onChange={(event) => {
                      const next = event.target.value;
                      onCurrencyChange(next);
                      // Re-render the price immediately in the new currency
                      // (INR ⇄ USD via the unified formatter, ₹50-rounded).
                      if (/\d/.test(draft.suggestedPrice)) {
                        update(
                          "suggestedPrice",
                          normalizeListingPrice(
                            draft.suggestedPrice,
                            next === "USD" ? "USD" : "INR",
                          ).displayRange,
                        );
                      }
                    }}
                    aria-label="Pricing currency (updates preview instantly)"
                  >
                    {["INR", "USD", "EUR", "GBP", "AED"].map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <span className="field-label-hint">
                    Updates preview instantly
                  </span>
                </div>
              )}

              <div className="price-basis">
                <div className="price-basis-head">
                  <span className="price-basis-title">
                    What this estimate is based on
                  </span>
                  <span className={`chip price-basis-chip is-${basisInfo.tone}`}>
                    {basisInfo.label}
                  </span>
                </div>

                <p className={`price-basis-summary is-${basisInfo.tone}`}>
                  {basisInfo.detail}
                </p>

                {basis.known.length > 0 && (
                  <div className="price-basis-tags">
                    {basis.known.map((item) => (
                      <span className="price-basis-tag is-known" key={item}>
                        <Check size={9} strokeWidth={2.6} aria-hidden />
                        {item}
                      </span>
                    ))}
                  </div>
                )}

                {basis.missing.length > 0 ? (
                  <p className="price-basis-missing">
                    <CircleHelp size={11} strokeWidth={2} aria-hidden />
                    <span>
                      Not provided: {basis.missing.join(", ")}. Add these under
                      product details to narrow the estimate.
                    </span>
                  </p>
                ) : (
                  <p className="price-basis-missing is-complete">
                    <Check size={11} strokeWidth={2.6} aria-hidden />
                    <span>
                      All key details for this product type were provided. The
                      price is still an AI estimate, not a market lookup.
                    </span>
                  </p>
                )}
              </div>

              <div className="edit-field">
                <div className="field-head">
                  <label className="field-label" htmlFor="listing-price">
                    Suggested price
                    <span className="field-label-hint">
                      Editable · AI estimate
                    </span>
                  </label>
                  <CopyFieldButton
                    value={formatPrice(draft.suggestedPrice)}
                    label="Price"
                  />
                </div>
                <input
                  id="listing-price"
                  className="input"
                  type="text"
                  value={draft.suggestedPrice}
                  onChange={(event) =>
                    update("suggestedPrice", event.target.value)
                  }
                  onBlur={(event) => {
                    const next = formatPrice(event.target.value);
                    if (next !== event.target.value)
                      update("suggestedPrice", next);
                  }}
                  placeholder={`e.g. ${currency === "INR" ? "₹1,999 INR" : "$24.99 USD"}`}
                />
              </div>

              <div className="edit-field">
                <div className="field-head">
                  <label className="field-label" htmlFor="listing-price-note">
                    Pricing note
                    <span className="field-label-hint">
                      Included in exports
                    </span>
                  </label>
                  <CopyFieldButton
                    value={draft.suggestedPriceNote}
                    label="Price note"
                  />
                </div>
                <textarea
                  id="listing-price-note"
                  className="input"
                  rows={2}
                  value={draft.suggestedPriceNote}
                  onChange={(event) =>
                    update("suggestedPriceNote", event.target.value)
                  }
                  placeholder="A note explaining that the price is an estimate"
                />
              </div>
            </EditorSection>

            <div className="export-bar">
              <div className="export-left">
                <span className="export-icon" aria-hidden>
                  <Download size={14} strokeWidth={2} />
                </span>
                <div>
                  <div className="export-title">Export listing</div>
                  <div className="export-sub">
                    {
                      EXPORT_PLATFORMS.find(
                        (option) => option.value === exportPlatform,
                      )?.label
                    }{" "}
                    format · reflects your edits
                  </div>
                </div>
              </div>

              <div className="export-actions">
                <label className="export-platform">
                  <span>Platform format</span>
                  <select
                    className="input export-platform-select"
                    value={exportPlatform}
                    onChange={(event) =>
                      setExportPlatform(event.target.value as ExportPlatform)
                    }
                    aria-label="Export platform format"
                  >
                    {EXPORT_PLATFORMS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <a
                  className="btn btn-secondary btn-sm"
                  href="https://www.olx.in/posting"
                  target="_blank"
                  rel="noreferrer"
                >
                  Sell on OLX ↗
                </a>
                <a
                  className="btn btn-secondary btn-sm"
                  href="https://www.facebook.com/marketplace/create/item/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Sell on Facebook ↗
                </a>
                {extensionReady &&
                  (uiVersion === "lusion" ? (
                    <LusionPillButton
                      variant="cobalt"
                      onClick={sendToAutofill}
                    >
                      Send to autofill
                    </LusionPillButton>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={sendToAutofill}
                      title="Send this draft to the Pixlist Autofill extension (OLX / Facebook)"
                    >
                      <Sparkles size={12} strokeWidth={2} aria-hidden />
                      Send to autofill
                    </button>
                  ))}
                {uiVersion === "lusion" ? (
                  <LusionPillButton variant="light" onClick={copySummary}>
                    {summaryCopied ? "Copied ✓" : "Copy listing"}
                  </LusionPillButton>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => copy(exportText, "Full listing")}
                  >
                    {copiedField === "Full listing" ? (
                      <Check size={12} strokeWidth={2.6} aria-hidden />
                    ) : (
                      <Copy size={12} strokeWidth={2} aria-hidden />
                    )}
                    {copiedField === "Full listing"
                      ? "Copied"
                      : "Copy listing"}
                  </button>
                )}
                {uiVersion === "lusion" ? (
                  <LusionPillButton variant="cobalt" onClick={download}>
                    Download .txt
                  </LusionPillButton>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={download}
                  >
                    <Download size={12} strokeWidth={2} aria-hidden />
                    Download .txt
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
