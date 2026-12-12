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
import type { ProductDetails, ProductListing } from "../types";
import { toast } from "./Toast";

interface ListingResultsProps {
  listing: ProductListing;
  imageSrcs: string[];
  generatedAt: number;
  details?: ProductDetails;
  currency?: string;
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

function buildExportText(listing: ProductListing): string {
  const lines: string[] = [];
  const features = cleanList(listing.keyFeatures);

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
    lines.push(`Suggested Price (AI estimate): ${listing.suggestedPrice}`);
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
  generatedAt,
  details,
  currency = "USD",
}: ListingResultsProps) {
  const [draft, setDraft] = useState<ProductListing>(() => ({
    ...listing,
    keyFeatures: [...listing.keyFeatures],
  }));
  const [tagInput, setTagInput] = useState("");
  const [previewIndex, setPreviewIndex] = useState(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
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
  }, []);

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
  const exportText = useMemo(() => buildExportText(draft), [draft]);

  // Honest pricing context: what the estimate is grounded in, and what is
  // still unknown. This never implies a live market lookup.
  const basis = useMemo(
    () => detailStatus(details, listing.category),
    [details, listing.category],
  );
  const basisInfo = useMemo(() => estimateBasis(basis), [basis]);

  const originalDraft = useMemo<ProductListing>(
    () => ({ ...listing, keyFeatures: [...listing.keyFeatures] }),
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
  const healthTone =
    health.score >= 75 ? "good" : health.score >= 55 ? "warn" : "bad";

  const resetDraft = useCallback(() => {
    setDraft(originalDraft);
    setTagInput("");
    toast("Reverted to the AI draft", "info");
  }, [originalDraft]);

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
      toast("Listing downloaded as .txt");
    } catch {
      toast("Could not download the listing", "error");
    }
  }, [draft.productName, exportText]);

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
            AI draft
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
          <span className="health-title">
            <Gauge size={14} strokeWidth={2} aria-hidden />
            Listing Health Check
          </span>
          <span className="health-score-wrap">
            <span className={`chip health-grade is-${healthTone}`}>
              {health.grade}
            </span>
            <span className="health-score">
              {health.score}
              <span className="health-score-max">/100</span>
            </span>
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
            style={{ width: `${health.score}%` }}
          />
        </div>

        {health.issues.length === 0 ? (
          <p className="health-ok">
            <Check size={14} strokeWidth={2.4} aria-hidden />
            All checks pass — complete, specific, and ready to export.
          </p>
        ) : (
          <ul className="health-list">
            {health.issues.map((item) => (
              <li key={item.id} className={`health-item is-${item.status}`}>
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
              </li>
            ))}
          </ul>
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
                  className={`preview-price${
                    draft.suggestedPrice ? "" : " is-empty"
                  }`}
                >
                  {draft.suggestedPrice || "Price pending"}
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
                  className="input input-title"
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
                  className="input"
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
                    value={draft.suggestedPrice}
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
                    Plain text · reflects your edits
                  </div>
                </div>
              </div>

              <div className="export-actions">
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
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={download}
                >
                  <Download size={12} strokeWidth={2} aria-hidden />
                  Download .txt
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
