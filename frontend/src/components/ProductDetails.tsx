import { useState } from "react";
import { ChevronDown, CircleHelp, SlidersHorizontal } from "lucide-react";
import {
  CONDITIONS,
  DETAIL_FIELD_META,
  PRODUCT_TYPES,
  RAM_OPTIONS,
  STORAGE_SIZE_OPTIONS,
  STORAGE_TYPE_OPTIONS,
  detailsCount,
  fieldsForType,
} from "../details";
import type { ProductDetails, ProductType } from "../types";

interface ProductDetailsFormProps {
  value: ProductDetails;
  onChange: (next: ProductDetails) => void;
  detectedFields?: string[];
  disabled?: boolean;
}

function parseStorageSize(storage: string): string {
  const sizes = ["More than 2 TB", "2 TB", "1 TB", "512 GB", "256 GB", "128 GB"];
  return sizes.find((size) => storage.includes(size)) ?? "";
}

function parseStorageType(storage: string): string {
  if (/\bSSD\b/i.test(storage)) return "SSD";
  if (/\bHDD\b/i.test(storage)) return "HDD";
  return "";
}

/**
 * Optional seller-provided specs. A photo cannot show condition, model, specs
 * or age, so collecting them here keeps the AI from guessing — particularly on
 * the price estimate. The visible fields follow the chosen product type so the
 * form stays short. Collapsible so it never blocks the core flow.
 */
export function ProductDetailsForm({
  value,
  onChange,
  detectedFields,
  disabled = false,
}: ProductDetailsFormProps) {
  const [open, setOpen] = useState(true);
  const filled = detailsCount(value);
  const fields = fieldsForType(value.productType);

  const set = <K extends keyof ProductDetails>(
    key: K,
    next: ProductDetails[K],
  ) => onChange({ ...value, [key]: next });

  // Computing specs (RAM/storage/CPU/GPU) are offered for Electronics and for
  // Auto-detect alike: detection happens during generation, so in Auto mode
  // the seller may be listing a laptop/phone/tablet whose specs a photo
  // cannot show. The fields stay optional and harmless for other products.
  const showComputing =
    value.productType === "electronics" || value.productType === "auto";
  const genericFields = showComputing
    ? fields.filter(
        (field) =>
          field !== "processor" &&
          field !== "gpu" &&
          field !== "ram" &&
          field !== "storage",
      )
    : fields;
  const [cpuRevealed, setCpuRevealed] = useState(false);
  const [gpuRevealed, setGpuRevealed] = useState(false);
  const cpuOpen = cpuRevealed || value.processor.trim().length > 0;
  const gpuOpen = gpuRevealed || value.gpu.trim().length > 0;
  const storageSize = parseStorageSize(value.storage);
  const storageType = parseStorageType(value.storage);
  const setStorage = (size: string, type: string) => {
    const parts = [size, type].filter(Boolean);
    set("storage", parts.join(" "));
  };

  const typeLabel =
    PRODUCT_TYPES.find((option) => option.value === value.productType)?.label ??
    "Auto-detect";

  return (
    <div className={`details${open ? " is-open" : ""}`}>
      <button
        type="button"
        className="details-toggle"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-controls="product-details-fields"
      >
        <span className="details-toggle-icon" aria-hidden>
          <SlidersHorizontal size={13} strokeWidth={1.9} />
        </span>
        <span className="details-toggle-copy">
          <span className="details-toggle-title">Product details</span>
          <span className="details-toggle-sub">
            {filled > 0
              ? `${filled} detail${filled === 1 ? "" : "s"} added`
              : "Optional — sharpens the copy and price"}
          </span>
        </span>
        <ChevronDown
          className="details-chevron"
          size={14}
          strokeWidth={2}
          aria-hidden
        />
      </button>

      {open && (
        <div className="details-body" id="product-details-fields">
          <div className="details-note">
            <CircleHelp size={12} strokeWidth={2} aria-hidden />
            <p>
              A photo can't show condition, model or specs. Add what you know —
              the fields below match the product type.
            </p>
          </div>

          <div className="details-grid">
            <label className="details-field details-field-wide">
              <span className="details-label">Product type</span>
              <select
                className="input"
                value={value.productType}
                onChange={(event) =>
                  set("productType", event.target.value as ProductType)
                }
                disabled={disabled}
              >
                {PRODUCT_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="details-field-hint">
                {value.productType === "auto"
                  ? "Pixlist will infer the type from the photo."
                  : `Showing ${typeLabel.toLowerCase()} details.`}
              </span>
            </label>

            <label className="details-field">
              <span className="details-label">Condition</span>
              <select
                className="input"
                value={value.condition}
                onChange={(event) => set("condition", event.target.value)}
                disabled={disabled}
              >
                <option value="">Not specified</option>
                {CONDITIONS.map((condition) => (
                  <option key={condition} value={condition}>
                    {condition}
                  </option>
                ))}
              </select>
            </label>

            <label className="details-field">
              <span className="details-label">Age / usage</span>
              <input
                className="input"
                type="text"
                value={value.age}
                onChange={(event) => set("age", event.target.value)}
                placeholder={DETAIL_FIELD_META.age.placeholder}
                disabled={disabled}
              />
            </label>

            {genericFields.map((field) => (
              <label className="details-field" key={field}>
                <span className="details-label">
                  {value.productType === "retail" && field === "model"
                    ? "Variant / pack"
                    : DETAIL_FIELD_META[field].label}
                </span>
                <input
                  className="input"
                  type="text"
                  value={value[field]}
                  onChange={(event) => set(field, event.target.value)}
                  placeholder={
                    value.productType === "retail" && field === "model"
                      ? "e.g. Gold Milk 500ml, Masala Maggi 12-pack"
                      : DETAIL_FIELD_META[field].placeholder
                  }
                  disabled={disabled}
                />
                {detectedFields?.includes(field) && (
                  <span className="details-field-hint">
                    Detected from photo — confirm or edit
                  </span>
                )}
              </label>
            ))}

            {showComputing && (
              <div className="details-field details-field-wide details-computing">
                <span className="details-label">
                  Computing specs
                  <span className="details-field-hint">
                    {value.productType === "auto"
                      ? "For laptops, phones, tablets and computers — a photo can't show these, and they drive the price."
                      : "RAM, storage, CPU and GPU drive the price estimate."}
                  </span>
                </span>
                <div className="details-computing-grid">
                  <label className="details-field">
                    <span className="details-label">RAM</span>
                    <select
                      className="input"
                      value={value.ram}
                      onChange={(event) => set("ram", event.target.value)}
                      disabled={disabled}
                    >
                      <option value="">Not specified</option>
                      {RAM_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="details-field">
                    <span className="details-label">Storage size</span>
                    <select
                      className="input"
                      value={storageSize}
                      onChange={(event) =>
                        setStorage(event.target.value, storageType)
                      }
                      disabled={disabled}
                    >
                      <option value="">Not specified</option>
                      {STORAGE_SIZE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="details-field">
                    <span className="details-label">Storage type</span>
                    <select
                      className="input"
                      value={storageType}
                      onChange={(event) =>
                        setStorage(storageSize, event.target.value)
                      }
                      disabled={disabled}
                    >
                      <option value="">Not specified</option>
                      {STORAGE_TYPE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="details-field">
                    <span className="details-label">CPU</span>
                    <select
                      className="input"
                      value={cpuOpen ? "yes" : "no"}
                      onChange={(event) => {
                        if (event.target.value === "yes") {
                          setCpuRevealed(true);
                        } else {
                          setCpuRevealed(false);
                          set("processor", "");
                        }
                      }}
                      disabled={disabled}
                    >
                      <option value="no">Don't know</option>
                      <option value="yes">Yes — I'll type it</option>
                    </select>
                  </label>

                  {cpuOpen && (
                    <label className="details-field">
                      <span className="details-label">CPU model</span>
                      <input
                        className="input"
                        type="text"
                        value={value.processor}
                        onChange={(event) =>
                          set("processor", event.target.value)
                        }
                        placeholder="e.g. Intel Core i7-12700H"
                        disabled={disabled}
                      />
                    </label>
                  )}

                  <label className="details-field">
                    <span className="details-label">GPU</span>
                    <select
                      className="input"
                      value={gpuOpen ? "yes" : "no"}
                      onChange={(event) => {
                        if (event.target.value === "yes") {
                          setGpuRevealed(true);
                        } else {
                          setGpuRevealed(false);
                          set("gpu", "");
                        }
                      }}
                      disabled={disabled}
                    >
                      <option value="no">Don't know</option>
                      <option value="yes">Yes — I'll type it</option>
                    </select>
                  </label>

                  {gpuOpen && (
                    <label className="details-field">
                      <span className="details-label">GPU model</span>
                      <input
                        className="input"
                        type="text"
                        value={value.gpu}
                        onChange={(event) => set("gpu", event.target.value)}
                        placeholder="e.g. NVIDIA RTX 4060"
                        disabled={disabled}
                      />
                    </label>
                  )}
                </div>
              </div>
            )}

            <label className="details-field details-field-wide">
              <span className="details-label">Other details</span>
              <textarea
                className="input"
                rows={2}
                value={value.specs}
                onChange={(event) => set("specs", event.target.value)}
                placeholder="e.g. includes charger and original box"
                disabled={disabled}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
