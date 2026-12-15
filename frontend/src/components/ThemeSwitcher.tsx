/**
 * Tactile kinetic capsule switch (LUSION / FROST). One component for every
 * place the interface choice appears: Lusion header, Lusion menu card,
 * Frost sidebar footer.
 *
 * variant "light" = frosted track for light/alabaster surfaces
 * variant "dark"  = white-alpha track for the matte obsidian menu card
 */
export type UiVersion = "frost" | "lusion";

export function ThemeSwitcher({
  value,
  onChange,
  variant = "light",
  className = "",
}: {
  value: UiVersion;
  onChange: (next: UiVersion) => void;
  variant?: "light" | "dark";
  className?: string;
}) {
  return (
    <div
      className={`theme-switcher theme-switcher--${variant} ${className}`}
      role="group"
      aria-label="Studio interface"
    >
      <span
        className={`theme-switcher-thumb${value === "frost" ? " is-frost" : ""}`}
        aria-hidden="true"
      />
      <button
        type="button"
        className={`theme-switcher-option${
          value === "lusion" ? " is-active" : ""
        }`}
        aria-pressed={value === "lusion"}
        onClick={() => onChange("lusion")}
      >
        <span className="theme-switcher-dot" aria-hidden="true" />
        Lusion
      </button>
      <button
        type="button"
        className={`theme-switcher-option${
          value === "frost" ? " is-active" : ""
        }`}
        aria-pressed={value === "frost"}
        onClick={() => onChange("frost")}
      >
        <span className="theme-switcher-grid" aria-hidden="true" />
        Frost
      </button>
    </div>
  );
}

export default ThemeSwitcher;
