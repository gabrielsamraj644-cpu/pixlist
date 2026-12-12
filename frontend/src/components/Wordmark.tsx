/**
 * Shared Pixlist wordmark (icon + name + sub-line), used in the sidebar,
 * splash, theme-switch loader and hero label so the name is styled in
 * exactly one place. Frost: clean sans; Ledger: heading serif.
 */
interface WordmarkProps {
  uiVersion?: "frost" | "ledger";
  /** "stacked" = icon + name/sub copy; "inline" = name only (hero label). */
  variant?: "stacked" | "inline";
  size?: "md" | "lg";
  className?: string;
}

export default function Wordmark({
  uiVersion = "ledger",
  variant = "stacked",
  size = "md",
  className = "",
}: WordmarkProps) {
  if (variant === "inline") {
    return (
      <span className={`wordmark wordmark--inline wordmark--${size} ${className}`}>
        <span className="wordmark-name">Pixlist</span>
      </span>
    );
  }

  return (
    <span className={`wordmark wordmark--stacked wordmark--${size} ${className}`}>
      <img
        className="wordmark-icon"
        src={
          uiVersion === "frost"
            ? "/pixlist-icon-frost.svg"
            : "/pixlist-icon.svg"
        }
        alt=""
        width={36}
        height={36}
      />
      <span className="wordmark-copy">
        <span className="wordmark-name">Pixlist</span>
        <span className="wordmark-sub">Product studio</span>
      </span>
    </span>
  );
}
