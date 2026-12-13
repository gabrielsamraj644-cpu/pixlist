import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  AlertCircle,
  Image as ImageIcon,
  ImagePlus,
  Maximize2,
  Plus,
  Square,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { ConfigResponse } from "../types";

const FALLBACK_EXTENSIONS = [".jpg", ".jpeg", ".png"];
const FALLBACK_MIME_TYPES = ["image/jpeg", "image/png", "image/jpg"];

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Move the item at `index` to the front (used to pick the cover photo). */
function moveFirst<T>(items: T[], index: number): T[] {
  return [items[index], ...items.slice(0, index), ...items.slice(index + 1)];
}

/** Maximum photos per listing (first photo is the cover/main view). */
export const MAX_PHOTOS = 5;

export interface UploadState {
  files: File[];
  previews: string[];
  error: string | null;
  ready: boolean;
}

interface UploadZoneProps {
  config: ConfigResponse | null;
  value: UploadState;
  onChange: (next: UploadState) => void;
  disabled?: boolean;
  uiVersion?: "frost" | "lusion";
}

export function UploadZone({
  config,
  value,
  onChange,
  disabled = false,
  uiVersion = "frost",
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [dimensions, setDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const firstPreview = value.previews[0] ?? null;

  useEffect(() => {
    setDimensions(null);
  }, [firstPreview]);

  const openPicker = useCallback(() => {
    if (disabled) return;
    inputRef.current?.click();
  }, [disabled]);

  const clear = useCallback(() => {
    if (disabled) return;
    onChange({ files: [], previews: [], error: null, ready: false });
  }, [disabled, onChange]);

  const removeAt = useCallback(
    (index: number) => {
      if (disabled) return;
      onChange({
        files: value.files.filter((_, i) => i !== index),
        previews: value.previews.filter((_, i) => i !== index),
        error: null,
        ready: value.files.length > 1,
      });
    },
    [disabled, onChange, value.files, value.previews],
  );

  const makeCover = useCallback(
    (index: number) => {
      if (disabled || index === 0) return;
      onChange({
        ...value,
        files: moveFirst(value.files, index),
        previews: moveFirst(value.previews, index),
      });
    },
    [disabled, onChange, value],
  );

  const applyFiles = useCallback(
    (incoming: FileList | File[], append: boolean) => {
      const extensions =
        config?.allowedExtensions?.length
          ? config.allowedExtensions
          : FALLBACK_EXTENSIONS;
      const maxMb = config?.maxUploadSizeMb ?? 10;
      const picked = Array.from(incoming);
      if (!picked.length) return;

      for (const file of picked) {
        const extension = extensionOf(file.name);
        const extensionAllowed = extensions.some(
          (candidate) => candidate.toLowerCase() === extension,
        );
        const mimeAllowed =
          !file.type || FALLBACK_MIME_TYPES.includes(file.type.toLowerCase());

        if (!extensionAllowed || !mimeAllowed) {
          onChange({
            ...value,
            error: `"${file.name}" — unsupported file type. Please upload JPG or PNG images.`,
          });
          return;
        }

        if (file.size > maxMb * 1024 * 1024) {
          onChange({
            ...value,
            error: `"${file.name}" is too large. The maximum size is ${maxMb} MB each.`,
          });
          return;
        }

        if (file.size === 0) {
          onChange({
            ...value,
            error: `"${file.name}" is empty. Please choose another image.`,
          });
          return;
        }
      }

      const baseFiles = append ? value.files : [];
      const basePreviews = append ? value.previews : [];
      const room = Math.max(0, MAX_PHOTOS - baseFiles.length);
      const accepted = picked.slice(0, room);
      const skipped = picked.length - accepted.length;

      // Object URLs are intentionally kept for the session: dashboard
      // history reuses the same previews.
      onChange({
        files: [...baseFiles, ...accepted],
        previews: [
          ...basePreviews,
          ...accepted.map((file) => URL.createObjectURL(file)),
        ],
        error:
          skipped > 0
            ? `Up to ${MAX_PHOTOS} photos per listing — ${skipped} extra file${skipped === 1 ? "" : "s"} skipped.`
            : null,
        ready: baseFiles.length + accepted.length > 0,
      });
    },
    [config, onChange, value],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (disabled) return;
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const dropped = event.dataTransfer.files;
      if (dropped?.length) applyFiles(dropped, value.files.length > 0);
    },
    [applyFiles, disabled, value.files.length],
  );

  const handleDragEnter = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (disabled) return;
      event.preventDefault();
      dragDepth.current += 1;
      setDragging(true);
    },
    [disabled],
  );

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (disabled) return;
      event.preventDefault();
    },
    [disabled],
  );

  const handleDragLeave = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (disabled) return;
      event.preventDefault();
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    },
    [disabled],
  );

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const picked = event.target.files;
      if (picked?.length) applyFiles(picked, value.files.length > 0);
      if (inputRef.current) inputRef.current.value = "";
    },
    [applyFiles, value.files.length],
  );

  const extensions = (
    config?.allowedExtensions?.length
      ? config.allowedExtensions
      : FALLBACK_EXTENSIONS
  )
    .map((ext) => ext.replace(/^\./, "").toUpperCase())
    .filter((ext, index, list) => list.indexOf(ext) === index);

  const maxMb = config?.maxUploadSizeMb ?? 10;
  const hasPreview = value.previews.length > 0;

  const shellClasses = [
    "upload-shell",
    disabled ? "is-disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClasses}>
      {hasPreview ? (
        <div
          className={`upload-preview${dragging ? " is-dragging" : ""}`}
          onDrop={handleDrop}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <img
            className="upload-preview-image"
            src={firstPreview ?? ""}
            alt={`Preview of ${value.files[0]?.name ?? "uploaded product"}`}
            onLoad={(event) => {
              const image = event.currentTarget;
              setDimensions({
                width: image.naturalWidth,
                height: image.naturalHeight,
              });
            }}
          />

          <div className="upload-preview-top">
            <span className="upload-preview-chip">
              <ImageIcon size={10} strokeWidth={2} aria-hidden />
              Cover image
            </span>
            <button
              type="button"
              className="upload-preview-remove"
              onClick={clear}
              disabled={disabled}
              aria-label="Remove product image"
              title="Remove image"
            >
              <Trash2 size={13} strokeWidth={2} />
            </button>
          </div>

          <div className="upload-preview-meta">
            <div className="upload-preview-meta-copy">
              {uiVersion === "lusion" && (
                <span className="lusion-photo-thumb">
                  <img src={firstPreview ?? ""} alt="" />
                  <span className="lusion-photo-main-badge">MAIN</span>
                  <button
                    type="button"
                    className="lusion-photo-thumb-remove"
                    onClick={() => removeAt(0)}
                    disabled={disabled || !value.files.length}
                    aria-label="Remove main photo"
                    title="Remove photo"
                  >
                    <X size={11} strokeWidth={2.4} aria-hidden />
                  </button>
                </span>
              )}
              <div className="lusion-photo-info">
                <div className="upload-preview-name">
                  {value.files[0]?.name ?? "Product image"}
                </div>
                <div className="upload-preview-sub">
                  {value.files.length > 1
                    ? `${value.files.length} photos · `
                    : ""}
                  {dimensions
                    ? `${dimensions.width} × ${dimensions.height} px · `
                    : ""}
                  {value.files[0]
                    ? formatBytes(value.files[0].size)
                    : "Ready for preview"}
                </div>
              </div>
            </div>
            <div className="upload-preview-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={openPicker}
                disabled={disabled || value.files.length >= MAX_PHOTOS}
              >
                <Plus size={12} strokeWidth={2} aria-hidden />
                Add photo
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={clear}
                disabled={disabled}
                aria-label="Remove product image"
                title="Remove image"
              >
                <Trash2 size={13} strokeWidth={2} />
              </button>
            </div>
          </div>

          <div className="upload-thumbs">
            {value.previews.map((preview, index) => (
              <span
                className={`upload-thumb${index === 0 ? " is-cover" : ""}`}
                key={`${preview}-${index}`}
              >
                <button
                  type="button"
                  className="upload-thumb-main"
                  onClick={() => makeCover(index)}
                  disabled={disabled || index === 0}
                  title={index === 0 ? "Main photo" : "Make main photo"}
                  aria-label={
                    index === 0
                      ? "Main photo"
                      : `Make photo ${index + 1} the main photo`
                  }
                >
                  <img src={preview} alt="" />
                </button>
                <button
                  type="button"
                  className="upload-thumb-remove"
                  onClick={() => removeAt(index)}
                  disabled={disabled}
                  aria-label={`Remove photo ${index + 1}`}
                  title="Remove photo"
                >
                  <X size={11} strokeWidth={2.4} aria-hidden />
                </button>
                {index === 0 && (
                  <span className="upload-thumb-cover">Main</span>
                )}
              </span>
            ))}
            {value.files.length < MAX_PHOTOS && (
              <button
                type="button"
                className="upload-thumb upload-thumb-add"
                onClick={openPicker}
                disabled={disabled}
                aria-label="Add more photos"
                title={`Add photos (max ${MAX_PHOTOS})`}
              >
                <Plus size={16} strokeWidth={2} aria-hidden />
              </button>
            )}
          </div>

          {dragging && (
            <div className="drop-overlay">
              <span className="drop-overlay-inner">
                <Upload size={14} strokeWidth={2} />
                Drop to add photos
              </span>
            </div>
          )}
        </div>
      ) : (
        <div
          className={`dropzone${dragging ? " is-dragging" : ""}${
            value.error ? " is-error" : ""
          }`}
          onClick={openPicker}
          onDrop={handleDrop}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          data-disabled={disabled || undefined}
        >
          {uiVersion === "lusion" && (
            <>
              <span className="dz-cross dz-cross-tl" aria-hidden="true" />
              <span className="dz-cross dz-cross-tr" aria-hidden="true" />
              <span className="dz-cross dz-cross-bl" aria-hidden="true" />
              <span className="dz-cross dz-cross-br" aria-hidden="true" />
            </>
          )}
          <div className="dropzone-icon" aria-hidden>
            <ImagePlus size={22} strokeWidth={1.6} />
          </div>
          <div className="dropzone-title">Drop up to {MAX_PHOTOS} product photos</div>
          <p className="dropzone-text">
            One clear photo works — extra angles (back, ports, labels, flaws)
            help Gemini write more accurate copy.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm dropzone-browse"
            onClick={(event) => {
              event.stopPropagation();
              openPicker();
            }}
            disabled={disabled}
          >
            <Upload size={12} strokeWidth={2} aria-hidden />
            Browse files
          </button>
          <div className="dropzone-meta">
            {extensions.join(" · ")} · up to {maxMb} MB each · max {MAX_PHOTOS} photos
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        multiple
        onChange={handleInputChange}
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        disabled={disabled}
      />

      {value.error && (
        <div className="alert alert-danger" role="alert" style={{ marginTop: 10 }}>
          <AlertCircle
            className="alert-icon"
            size={14}
            strokeWidth={2}
            aria-hidden
          />
          <div className="alert-body">{value.error}</div>
        </div>
      )}

      {uiVersion === "lusion" ? (
        <p className="upload-tip-line">
          Tip: Natural light and clear angles (front, back, labels) improve
          accuracy.
        </p>
      ) : (
      <div className="upload-tips">
        <div className="upload-tip">
          <div className="upload-tip-title">
            <Sun size={10} strokeWidth={2} aria-hidden />
            Natural light
          </div>
          <div className="upload-tip-text">Avoid harsh shadows</div>
        </div>
        <div className="upload-tip">
          <div className="upload-tip-title">
            <Square size={10} strokeWidth={2} aria-hidden />
            Clean backdrop
          </div>
          <div className="upload-tip-text">Keep focus on the product</div>
        </div>
        <div className="upload-tip">
          <div className="upload-tip-title">
            <Maximize2 size={10} strokeWidth={2} aria-hidden />
            Full frame
          </div>
          <div className="upload-tip-text">Show the whole item</div>
        </div>
      </div>
      )}
    </div>
  );
}
