import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MotionConfig, motion } from "framer-motion";
import Lenis from "lenis";
import {
  Menu,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
} from "lucide-react";
import { UploadZone, type UploadState } from "./components/UploadZone";
import { GenerationPanel } from "./components/GenerationPanel";
import CrystalBanner from "./components/CrystalBanner";
import { ListingResults } from "./components/ListingResults";
import { Dashboard } from "./components/Dashboard";
import { History } from "./components/History";
import { Sidebar } from "./components/Sidebar";
import Wordmark from "./components/Wordmark";
import MotionCheck from "./components/MotionCheck";
import { LusionSculptureCanvas } from "./components/lusion/LusionSculptureCanvas";
import {
  LusionPillButton,
  LusionTiltSurface,
} from "./components/lusion/LusionUI";
import { KineticDecodeText } from "./components/lusion/LusionUI";
import { LusionMenu } from "./components/lusion/LusionMenu";
import { formatPrice, parsePriceNumbers } from "./price";

/** Tilt ceramic panel wrapper used only in Lusion mode (plain fragment
 * otherwise). The rAF-damped tilt keeps transforms off React's render path
 * so forms stay lag-free over the WebGL canvas. */
function StagePanel({
  enabled,
  maxTilt = 3,
  className = "",
  children,
}: {
  enabled: boolean;
  maxTilt?: number;
  className?: string;
  children: ReactNode;
}) {
  return enabled ? (
    <LusionTiltSurface
      maxTilt={maxTilt}
      className={`lusion-stage-panel ${className}`}
    >
      {children}
    </LusionTiltSurface>
  ) : (
    <Fragment>{children}</Fragment>
  );
}
import { MOTION } from "./motion";
import { ToastProvider } from "./components/Toast";
import {
  checkHealth,
  detectProductType,
  fetchConfig,
  generateListing,
} from "./api";
import {
  EMPTY_DETAILS,
  extractDetectedDetails,
  normaliseDetails,
  productTypeForDetection,
} from "./details";
import {
  entryToStored,
  parseStoredHistory,
  serializeHistory,
  STORAGE_KEY,
  storedToEntry,
} from "./persistence";
import type { ProductListing } from "./types";
import type {
  AppView,
  ConfigResponse,
  GenerationStatus,
  ProductDetails,
  SessionListing,
} from "./types";

const EMPTY_UPLOAD: UploadState = {
  files: [],
  previews: [],
  error: null,
  ready: false,
};

/** Deliberately poor sample listing for the Health Check demo (labelled). */
const SAMPLE_WEAK_LISTING: ProductListing = {
  productName: "Nice jacket",
  shortDescription: "A nice jacket for sale.",
  detailedDescription: "It is a jacket that you can wear.",
  category: "Clothing",
  keyFeatures: ["Nice jacket", "Looks great"],
  keywords: "",
  suggestedPrice: "$50 USD",
  suggestedPriceNote: "",
};

const SAMPLE_WEAK_DETAILS: ProductDetails = {
  ...EMPTY_DETAILS,
  productType: "clothing",
  size: "M",
  colour: "Black",
};

/** Saved example result (captured from a real Dell G7 generation, 12 Dec 2026)
 *  used only by the demo fallback when the API is unreachable. Clearly
 *  labelled in the UI; never presented as a fresh AI result. */
const DEMO_FALLBACK_LISTING: ProductListing = {
  productName: "Dell G7 7500 Gaming Laptop",
  shortDescription:
    "Dell G7 7500 laptop with backlit keyboard, offered in fair condition after 4 years of use.",
  detailedDescription:
    "This Dell G7 7500 laptop is a used device with a 4-year usage history, listed in fair condition. It features a built-in keyboard with red backlighting, an integrated touchpad, and a display screen bearing the Dell logo on the lower bezel.",
  category: "Electronics",
  keyFeatures: [
    "Clamshell laptop design with integrated keyboard and trackpad",
    "Red backlit keyboard layout with visible character markings",
    "Dell brand logo positioned on the lower screen bezel",
    "NVIDIA GeForce sticker placed on the lower right palm rest",
    "Dell G7 series identification label on the lower left palm rest",
  ],
  keywords: "Dell, laptop, gaming laptop, G7, G7 7500, used laptop, Dell computer",
  suggestedPrice: "₹25,000 - ₹35,000 INR",
  suggestedPriceNote:
    "This is an AI-generated estimate and not a verified market value; sellers should adjust based on their market, platform fees, and exact specifications such as processor, RAM, and storage capacity which are currently unknown.",
};

const VIEW_META: Record<AppView, { title: string; description: string; crumb: string }> = {
  overview: {
    title: "Overview",
    description:
      "Your product studio, session activity and AI readiness at a glance.",
    crumb: "Overview",
  },
  studio: {
    title: "Create listing",
    description: "Upload a product photo and shape a listing ready to publish.",
    crumb: "Create listing",
  },
  history: {
    title: "Listing history",
    description: "Reopen a draft from this session and keep refining it.",
    crumb: "History",
  },
};

/**
 * Resolves once web fonts are ready and both logo images have loaded.
 * Loading screens (splash, theme switch) wait for this before hiding so
 * the wordmark never pops in unstyled. Cached: computed once per session.
 */
let assetsReadyPromise: Promise<void> | null = null;
function whenAssetsReady(): Promise<void> {
  if (assetsReadyPromise) return assetsReadyPromise;
  assetsReadyPromise = (async () => {
    try {
      await document.fonts.ready;
    } catch {
      /* fonts API unavailable: proceed without it */
    }
    await Promise.all(
      ["/pixlist-icon.svg", "/pixlist-icon-frost.svg"].map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = src;
          }),
      ),
    );
  })();
  return assetsReadyPromise;
}

function initialUiVersion(): "frost" | "lusion" {
  // Synchronous: index.html sets data-ui before first paint; localStorage
  // is the fallback so React never renders the wrong theme for a frame.
  const rawUi = document.documentElement.dataset.ui;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem("pixlist-theme-version");
  } catch {
    /* storage blocked: dataset/default decides */
  }
  const raw = rawUi || stored;
  const initial = raw === "frost" || raw === "v1" ? "frost" : "lusion";
  document.documentElement.dataset.ui = initial;
  return initial;
}

/**
 * Brightness per version: Spatial and Frost both default to dark.
 * A brightness the user picked inside a version is remembered per version
 * (pixlist-theme-<version>, with the old ledger key migrated for Spatial);
 * the legacy shared key is the next fallback.
 */
function brightnessForVersion(
  version: "frost" | "lusion",
): "dark" | "light" {
  try {
    const perVersion =
      window.localStorage.getItem(`pixlist-theme-${version}`) ||
      (version === "lusion"
        ? window.localStorage.getItem("pixlist-theme-ledger")
        : null);
    if (perVersion === "light" || perVersion === "dark") return perVersion;
    const legacy = window.localStorage.getItem("pixlist-theme");
    if (legacy === "light" || legacy === "dark") return legacy;
  } catch {
    /* storage blocked: fall through to the version default */
  }
  return version === "lusion" ? "light" : "dark";
}

export default function App() {
  const [view, setView] = useState<AppView>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState>(EMPTY_UPLOAD);
  const [details, setDetails] = useState<ProductDetails>(EMPTY_DETAILS);
  const [generation, setGeneration] = useState<GenerationStatus>({
    state: "idle",
  });
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [history, setHistory] = useState<SessionListing[]>([]);
  const [exportTimings, setExportTimings] = useState<number[]>(() => {
    try {
      const raw = window.localStorage.getItem("pixlist-export-timings-v1");
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed
            .filter(
              (n): n is number =>
                typeof n === "number" && Number.isFinite(n) && n >= 0,
            )
            .slice(-20)
        : [];
    } catch {
      return [];
    }
  });
  const uploadStartedAtRef = useRef<number | null>(null);
  const [detectedKey, setDetectedKey] = useState<string | null>(null);
  const [navFading, setNavFading] = useState(false);
  const [routeAnim, setRouteAnim] = useState<{ leaving: boolean } | null>(
    null,
  );
  const [routeIncoming, setRouteIncoming] = useState(false);
  const routeTimerRefs = useRef<number[]>([]);
  const [detectedFields, setDetectedFields] = useState<string[]>([]);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const initial = brightnessForVersion(initialUiVersion());
    document.documentElement.dataset.theme = initial;
    return initial;
  });

  const handleToggleTheme = useCallback(() => {
    setTheme((previous) => {
      const next = previous === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem("pixlist-theme", next);
        const version =
          document.documentElement.dataset.ui === "frost"
            ? "frost"
            : "lusion";
        window.localStorage.setItem(`pixlist-theme-${version}`, next);
      } catch {
        /* session-only fallback */
      }
      return next;
    });
  }, []);

  // Interface version: "lusion" (workbench, default) or "frost" (icy). The inline
  // script in index.html sets data-ui before first paint; this state mirrors
  // it for React (Dashboard hero) and the topbar toggle. Storage failures
  // fall back to session-only.
  const [uiVersion, setUiVersion] = useState<"frost" | "lusion">(
    initialUiVersion,
  );

  // Branded loading screen shown briefly whenever the version switches.
  const [themeLoader, setThemeLoader] = useState<{
    target: "frost" | "lusion";
    leaving: boolean;
  } | null>(null);
  const themeLoaderTimers = useRef<number[]>([]);
  const themeLoaderSeq = useRef(0);
  const [lusionMenuOpen, setLusionMenuOpen] = useState(false);
  // Lusion stage readout: IntersectionObserver only (no per-frame state;
  // the Three.js canvas reads window.scrollY itself, zero re-renders).
  const [activeStage, setActiveStage] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    if (uiVersion !== "lusion") return;
    const ids = ["lusion-hero", "lusion-studio", "lusion-archive"] as const;
    // Center-band rootMargin instead of a plain 0.35 ratio threshold: the
    // studio stage is taller than the viewport, so its intersection ratio
    // can never reach 0.35. The band fires when a stage crosses mid-screen.
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = ids.indexOf(entry.target.id as (typeof ids)[number]);
            if (idx >= 0) setActiveStage(idx as 0 | 1 | 2);
          }
        });
      },
      { threshold: 0, rootMargin: "-40% 0px -40% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [uiVersion, view]);

  const handleSetUiVersion = useCallback((next: "frost" | "lusion") => {
    document.documentElement.dataset.ui = next;
    try {
      window.localStorage.setItem("pixlist-theme-version", next);
      window.localStorage.removeItem("pixlist-ui-version");
    } catch {
      /* session-only fallback */
    }
    setUiVersion(next);
    // Switching version also applies that version's default brightness
    // (remembered per version) and returns to Overview, under the loader.
    const brightness = brightnessForVersion(next);
    document.documentElement.dataset.theme = brightness;
    setTheme(brightness);
    setView("overview");
    setMobileOpen(false);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    themeLoaderTimers.current.forEach((timer) =>
      window.clearTimeout(timer),
    );
    const seq = ++themeLoaderSeq.current;
    setThemeLoader({ target: next, leaving: false });
    void whenAssetsReady().then(() => {
      if (seq !== themeLoaderSeq.current) return;
      themeLoaderTimers.current = [
        window.setTimeout(
          () =>
            setThemeLoader((previous) =>
              previous ? { ...previous, leaving: true } : previous,
            ),
          reduced ? MOTION.themeLoaderLeaveReduced : MOTION.themeLoaderLeave,
        ),
        window.setTimeout(
          () => setThemeLoader(null),
          reduced
            ? MOTION.themeLoaderTotalReduced
            : MOTION.themeLoaderTotal,
        ),
      ];
    });
  }, []);

  // Theme-aware favicon: Frost tile vs Ledger tag.
  useEffect(() => {
    const href =
      uiVersion === "frost"
        ? "/pixlist-icon-frost.svg"
        : "/pixlist-icon.svg";
    document
      .querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
      .forEach((link) => {
        link.setAttribute("href", href);
      });
  }, [uiVersion]);
  const [currencyPref, setCurrencyPref] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem("pixlist-currency");
    } catch {
      return null;
    }
  });
  const detectSignatureRef = useRef<string>("");
  const lenisRef = useRef<Lenis | null>(null);
  const scrollTimer = useRef<number | null>(null);
  const transitionTimer = useRef<number | null>(null);

  /* -------------------------------------------------------------------------
   * Backend status and configuration
   * ----------------------------------------------------------------------- */

  const loadConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const nextConfig = await fetchConfig();
      setConfig(nextConfig);
      setConfigError(null);
    } catch (error) {
      setConfigError(
        error instanceof Error
          ? error.message
          : "Could not read the backend configuration.",
      );
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    let alive = true;
    let timer: number | undefined;

    const tick = async () => {
      try {
        await checkHealth();
        if (alive) setBackendOnline(true);
      } catch {
        if (alive) setBackendOnline(false);
      }
      if (alive) timer = window.setTimeout(tick, 15_000);
    };

    void tick();

    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  useEffect(
    () => () => {
      if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
      if (transitionTimer.current)
        window.clearTimeout(transitionTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const refreshStatus = useCallback(async () => {
    setBackendOnline(null);
    try {
      await checkHealth();
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    }
    await loadConfig();
  }, [loadConfig]);

  /* -------------------------------------------------------------------------
   * Studio actions
   * ----------------------------------------------------------------------- */

  /* Persistent history: revive drafts once on mount, then save on change.
   * Guarded by historyLoadedRef so the initial empty state can never
   * overwrite stored drafts before loading finishes; storage failures
   * (quota/privacy mode) degrade to session-only behaviour. */
  const historyLoadedRef = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const stored = parseStoredHistory(
          window.localStorage.getItem(STORAGE_KEY),
        );
        const revived = (
          await Promise.all(stored.map(storedToEntry))
        ).filter((entry): entry is SessionListing => Boolean(entry));
        if (alive && revived.length > 0) setHistory(revived);
      } catch {
        /* session-only fallback */
      } finally {
        if (alive) historyLoadedRef.current = true;
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!historyLoadedRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const stored = await Promise.all(history.map(entryToStored));
        if (!cancelled) {
          window.localStorage.setItem(STORAGE_KEY, serializeHistory(stored));
        }
      } catch (error) {
        console.warn("Pixlist: could not persist history", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [history]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "pixlist-export-timings-v1",
        JSON.stringify(exportTimings),
      );
    } catch {
      /* session-only fallback */
    }
  }, [exportTimings]);

  /* Two-pass detection: when photos are added while the type is Auto-detect,
   * classify the product first so the right detail fields open (e.g.
   * computing specs for a laptop). Assistive only — failures silently leave
   * Auto untouched, and a manual type choice is never overridden. */
  useEffect(() => {
    if (!upload.files.length) {
      detectSignatureRef.current = "";
      setDetectedKey(null);
      return;
    }
    if (!config?.geminiConfigured || details.productType !== "auto") return;

    const signature = upload.files
      .map((file) => `${file.name}:${file.size}:${file.lastModified}`)
      .join("|");
    if (detectSignatureRef.current === signature) return;
    detectSignatureRef.current = signature;

    let alive = true;
    detectProductType(upload.files)
      .then((detected) => {
        if (!alive) return;
        setDetectedKey(detected);
        const mapped = productTypeForDetection(detected);
        if (mapped !== "other") {
          setDetails((previous) =>
            previous.productType === "auto"
              ? { ...previous, productType: mapped }
              : previous,
          );
        }
      })
      .catch(() => {
        /* Assistive only: stay on Auto-detect. */
      });
    return () => {
      alive = false;
    };
  }, [upload.files, details.productType, config?.geminiConfigured]);

  /* Frost keeps Lenis smooth scroll; Lusion uses useLusionScroll instead
   * (two inertial systems must never run at once). No startup splash:
   * the app opens directly on the active theme. Skipped entirely under
   * prefers-reduced-motion. */
  useEffect(() => {
    if (uiVersion !== "frost") return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenisRef.current = lenis;
    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [uiVersion]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-inview");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    const scan = () => {
      document
        .querySelectorAll("[data-reveal]:not(.is-inview)")
        .forEach((el) => io.observe(el));
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    // Failsafe: never leave content invisible if the observer misses.
    const failsafe = window.setTimeout(() => {
      document
        .querySelectorAll("[data-reveal]:not(.is-inview)")
        .forEach((el) => el.classList.add("is-inview"));
    }, 3000);
    return () => {
      io.disconnect();
      mo.disconnect();
      window.clearTimeout(failsafe);
    };
  }, []);

  const scrollToEditor = useCallback(() => {
    if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => {
      const target = document.getElementById("listing-editor");
      if (!target) return;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, { offset: -80, duration: 1.1 });
      } else {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 160);
  }, []);

  const handleUploadChange = useCallback(
    (next: UploadState) => {
      if (next.files.length > 0 && upload.files.length === 0) {
        uploadStartedAtRef.current = Date.now();
      } else if (next.files.length === 0) {
        uploadStartedAtRef.current = null;
      }
      setUpload(next);
      setGeneration((previous) => {
        if (previous.state === "generating") return previous;
        if (previous.state === "done" || previous.state === "error") {
          return { state: "idle" };
        }
        return previous;
      });
    },
    [upload.files.length],
  );

  const effectiveCurrency = currencyPref ?? config?.currency ?? "INR";

  const handleCurrencyChange = useCallback((next: string) => {
    setCurrencyPref(next);
    try {
      window.localStorage.setItem("pixlist-currency", next);
    } catch {
      /* session-only fallback */
    }
  }, []);

  const handleGenerate = useCallback(async () => {
    const files = upload.files;
    if (!files.length || generation.state === "generating") return;

    // Keep a previously generated draft so a failed regeneration does not
    // silently discard work the seller has already reviewed.
    const previous =
      generation.state === "done"
        ? {
            listing: generation.listing,
            exportText: generation.exportText,
            generatedAt: generation.generatedAt,
          }
        : generation.state === "error"
          ? generation.previous
          : undefined;

    // Clear any earlier error so the progress state is honest.
    setGeneration({ state: "generating" });

    try {
      const result = await generateListing(files, details, effectiveCurrency);
      setGeneration({
        state: "done",
        listing: result.listing,
        exportText: result.exportText,
        generatedAt: result.generatedAt,
      });

      // Photo-only pre-fill: adopt what the AI reported seeing (type/brand/
      // colour/model) into the optional fields, flagged for user confirmation.
      const detected = extractDetectedDetails(result.listing, details);
      if (Object.keys(detected).length > 0) {
        setDetectedFields(Object.keys(detected));
        setDetails((previous) => ({ ...previous, ...detected }));
      }

      const entry: SessionListing = {
        id: `${result.generatedAt}-${Math.random().toString(36).slice(2, 7)}`,
        listing: result.listing,
        exportText: result.exportText,
        generatedAt: result.generatedAt,
        imageSrcs: [...upload.previews],
        files: [...files],
        details,
      };
      setHistory((previousHistory) => [entry, ...previousHistory].slice(0, 8));
      scrollToEditor();
    } catch (error) {
      setGeneration({
        state: "error",
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred. Please try again.",
        previous,
      });
    }
  }, [
    generation,
    scrollToEditor,
    upload.files,
    upload.previews,
    details,
    effectiveCurrency,
  ]);

  const beginNavFade = useCallback(() => {
    setNavFading(true);
    if (transitionTimer.current)
      window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(
      () => setNavFading(false),
      300,
    );
  }, []);

  const handleStartOver = useCallback(() => {
    beginNavFade();
    setUpload(EMPTY_UPLOAD);
    setDetails(EMPTY_DETAILS);
    setDetectedKey(null);
    setDetectedFields([]);
    detectSignatureRef.current = "";
    setGeneration({ state: "idle" });
    setView("studio");
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { duration: 1.0 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handleDetailsChange = useCallback(
    (next: ProductDetails) => {
      // Manual edits clear the "Detected from photo" flag for that field.
      setDetectedFields((previous) =>
        previous.filter(
          (field) =>
            next[field as keyof ProductDetails] ===
            details[field as keyof ProductDetails],
        ),
      );
      setDetails(next);
    },
    [details],
  );

  /** Record seconds from first upload to a successful export (copy/download). */
  const recordExport = useCallback(() => {
    const start = uploadStartedAtRef.current;
    if (!start) return;
    const seconds = Math.round((Date.now() - start) / 1000);
    if (seconds < 0) return;
    setExportTimings((previous) => [...previous, seconds].slice(-20));
  }, []);

  /** Demo fallback: show the saved example result, clearly labelled. */
  const handleLoadDemoFallback = useCallback(() => {
    setGeneration({
      state: "done",
      listing: DEMO_FALLBACK_LISTING,
      exportText: "",
      generatedAt: Date.now(),
      demo: true,
    });
    setView("studio");
    scrollToEditor();
  }, [scrollToEditor]);

  const handleLoadSampleWeak = useCallback(() => {
    setDetails(SAMPLE_WEAK_DETAILS);
    setDetectedKey(null);
    setDetectedFields([]);
    detectSignatureRef.current = "";
    setGeneration({
      state: "done",
      listing: SAMPLE_WEAK_LISTING,
      exportText: "",
      generatedAt: Date.now(),
      sample: true,
    });
    setView("studio");
    scrollToEditor();
  }, [scrollToEditor]);

  const handleNavigate = useCallback(
    (next: AppView) => {
      setMobileOpen(false);
      if (next === view) return;
      beginNavFade();
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const swapView = () => {
        setView(next);
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: true });
        } else {
          window.scrollTo(0, 0);
        }
      };
      if (reduced) {
        swapView();
        return;
      }
      routeTimerRefs.current.forEach((timer) =>
        window.clearTimeout(timer),
      );
      setRouteAnim({ leaving: false });
      routeTimerRefs.current = [
        window.setTimeout(() => {
          swapView();
          setRouteIncoming(true);
          window.setTimeout(() => setRouteIncoming(false), 40);
        }, MOTION.routeSwap),
        window.setTimeout(() => {
          setRouteAnim((previous) =>
            previous ? { ...previous, leaving: true } : previous,
          );
        }, MOTION.routeLeave),
        window.setTimeout(() => setRouteAnim(null), MOTION.routeTotal),
      ];
    },
    [beginNavFade, view],
  );

  // Lusion stage navigation: native smooth scrollIntoView on click only
  // (inertial cleanup: no wheel hijack, no continuous state updates).
  const glideToSection = useCallback(
    (sectionId: string) => {
      setLusionMenuOpen(false);
      const scroll = () =>
        document
          .getElementById(sectionId)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      if (view === "history") {
        handleNavigate("overview");
        window.setTimeout(scroll, 500);
      } else {
        scroll();
      }
    },
    [handleNavigate, view],
  );

  const glideToHero = useCallback(
    () => glideToSection("lusion-hero"),
    [glideToSection],
  );

  const glideToStudio = useCallback(
    () => glideToSection("lusion-studio"),
    [glideToSection],
  );

  const glideToArchive = useCallback(
    () => glideToSection("lusion-archive"),
    [glideToSection],
  );

  /** Hero/CTA start: Lusion glides to the studio stage, Frost navigates. */
  const handleStartListing = useCallback(() => {
    if (uiVersion === "lusion") {
      glideToStudio();
    } else {
      handleNavigate("studio");
    }
  }, [glideToStudio, handleNavigate, uiVersion]);


  // Quick-drop from Overview: preloads the dropped file through the same
  // upload state path as the studio dropzone, then opens Create listing.
  const handleQuickDropFile = useCallback(
    (file: File) => {
      handleUploadChange({
        files: [file],
        previews: [URL.createObjectURL(file)],
        error: null,
        ready: true,
      });
      handleNavigate("studio");
    },
    [handleUploadChange, handleNavigate],
  );


  const handleDuplicateListing = useCallback((id: string) => {
    setHistory((previous) => {
      const source = previous.find((entry) => entry.id === id);
      if (!source) return previous;
      const copy: SessionListing = {
        ...source,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        listing: {
          ...source.listing,
          keyFeatures: [...source.listing.keyFeatures],
        },
        files: [...source.files],
        imageSrcs: [...source.imageSrcs],
        details: source.details ? { ...source.details } : undefined,
        generatedAt: Date.now(),
      };
      return [copy, ...previous].slice(0, 8);
    });
  }, []);

  const handleDeleteListing = useCallback((id: string) => {
    setHistory((previous) => previous.filter((entry) => entry.id !== id));
  }, []);

  const handleOpenSession = useCallback(
    (item: SessionListing) => {
      beginNavFade();
      setUpload({
        files: [...item.files],
        previews: [...item.imageSrcs],
        error: null,
        ready: true,
      });
      setDetails(normaliseDetails(item.details));
      setGeneration({
        state: "done",
        listing: item.listing,
        exportText: item.exportText,
        generatedAt: item.generatedAt,
      });
      setView("studio");
      setMobileOpen(false);
      if (uiVersion === "lusion") {
        // Lusion single page: glide to the Create Studio stage; Frost
        // keeps the editor jump exactly as before.
        window.setTimeout(() => {
          document
            .getElementById("lusion-studio")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 350);
      } else {
        scrollToEditor();
      }
    },
    [scrollToEditor, uiVersion],
  );

  const isStudio = view === "studio";
  // Stage shown in the Lusion header readout / dot rail (IO-driven).
  const effectiveStage: 0 | 1 | 2 = activeStage;
  // Menu preview data (mirrors Dashboard's portfolio math).
  const menuPortfolioValue = (() => {
    const priced = history
      .map((item) => parsePriceNumbers(item.listing.suggestedPrice))
      .filter((numbers) => numbers.length > 0);
    return priced.length
      ? `₹${Math.round(
          priced.reduce((sum, ns) => sum + Math.min(...ns), 0),
        ).toLocaleString("en-IN")} – ₹${Math.round(
          priced.reduce((sum, ns) => sum + Math.max(...ns), 0),
        ).toLocaleString("en-IN")}`
      : "—";
  })();
  const canReset =
    Boolean(upload.files.length || upload.error) ||
    generation.state !== "idle";
  const isGenerating = generation.state === "generating";

  const meta = VIEW_META[view];
  const pageTitle = meta.title;
  const breadcrumb = meta.crumb;

  if (window.location.pathname === "/motion-check") {
    return (
      <ToastProvider>
        <MotionCheck uiVersion={uiVersion} />
      </ToastProvider>
    );
  }

  // Studio stage content: rendered in its own view in Frost, and as the
  // middle stage of the single-page Lusion stack (Dashboard slot) so
  // Stage 02 is permanently mounted between hero and archive.
  const studioContent = (
    <>
              <CrystalBanner
                title="Create listing"
                kinetic={uiVersion === "lusion"}
              />

              <section id="lusion-studio" className="lusion-studio-section">
              <div className="studio-surface">
                {uiVersion === "lusion" && (
                  <div className="lusion-studio-head">
                    <div>
                      <span className="lusion-studio-index">02 / CREATE STUDIO</span>
                      <h2 className="lusion-studio-title">Stage &amp; generate.</h2>
                    </div>
                    <span className="lusion-studio-status">
                      OLX India · Facebook Marketplace
                    </span>
                  </div>
                )}
                <StagePanel
                  enabled={uiVersion === "lusion"}
                  className="lusion-panel-photo"
                >
                <section
                  className="studio-stage"
                  aria-labelledby="image-stage-title"
                >
                  <div className="studio-stage-head">
                    <div>
                      <span className="studio-step">01 · Product photo</span>
                      <h2 className="studio-stage-title" id="image-stage-title">
                        Start with one clear photo
                      </h2>
                      <p className="studio-stage-sub">
                        Natural light and a clean backdrop give the AI the best
                        read.
                      </p>
                    </div>
                    {!(uiVersion === "lusion" && !upload.ready) && (
                      <span
                        className={`chip${upload.ready ? " chip-accent" : ""}`}
                      >
                        {upload.ready ? "Ready" : "Required"}
                      </span>
                    )}
                  </div>
                  <div className="studio-stage-body">
                    <UploadZone
                      config={config}
                      value={upload}
                      onChange={handleUploadChange}
                      disabled={isGenerating}
                      uiVersion={uiVersion}
                    />
                  </div>
                </section>
                </StagePanel>

                <StagePanel
                  enabled={uiVersion === "lusion"}
                  className="lusion-panel-details"
                >
                <GenerationPanel
                  generation={generation}
                  config={config}
                  configLoading={configLoading}
                  configError={configError}
                  backendOnline={backendOnline}
                  fileReady={upload.ready}
                  details={details}
                  onDetailsChange={handleDetailsChange}
                  detectedKey={detectedKey}
                  detectedFields={detectedFields}
                  onLoadSampleWeak={handleLoadSampleWeak}
                  onLoadDemoFallback={handleLoadDemoFallback}
                  onGenerate={handleGenerate}
                  onReview={scrollToEditor}
                  onRetryConfig={refreshStatus}
                  uiVersion={uiVersion}
                />
                </StagePanel>
              </div>

              {generation.state === "done" && (
                <motion.div
                  key={generation.generatedAt}
                  style={uiVersion === "lusion" ? { marginTop: 32 } : undefined}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
                >
                  <StagePanel enabled={uiVersion === "lusion"} maxTilt={2.2}>
                  <ListingResults
                    listing={generation.listing}
                    imageSrcs={upload.previews}
                    sample={generation.sample}
                    demo={generation.demo}
                    onExported={recordExport}
                    generatedAt={generation.generatedAt}
                    details={details}
                    currency={effectiveCurrency}
                    onCurrencyChange={handleCurrencyChange} detectedKey={detectedKey} uiVersion={uiVersion}
                  />
                  </StagePanel>
                </motion.div>
              )}

              {generation.state === "error" && generation.previous && (
                <motion.div
                  key={`previous-${generation.previous.generatedAt}`}
                  style={uiVersion === "lusion" ? { marginTop: 32 } : undefined}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
                >
                  <div className="editor-stale-note" role="status">
                    <span className="editor-stale-dot" aria-hidden />
                    <span>
                      Regeneration failed, so your previous draft is still shown
                      below. Your details and edits were not discarded.
                    </span>
                  </div>
                  <StagePanel enabled={uiVersion === "lusion"} maxTilt={2.2}>
                  <ListingResults
                    listing={generation.previous.listing}
                    imageSrcs={upload.previews}
                    onExported={recordExport}
                    generatedAt={generation.previous.generatedAt}
                    details={details}
                    currency={effectiveCurrency}
                    onCurrencyChange={handleCurrencyChange} detectedKey={detectedKey} uiVersion={uiVersion}
                  />
                  </StagePanel>
                </motion.div>
              )}
            </section>
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
    <ToastProvider>
      {uiVersion === "lusion" && <LusionSculptureCanvas />}
      {uiVersion === "lusion" && (
        <div className="lusion-grain" aria-hidden="true" />
      )}
      {themeLoader && (
        <div
          className={`theme-loader theme-loader--${themeLoader.target}${
            themeLoader.leaving ? " is-leaving" : ""
          }`}
          role="status"
          aria-label={`Switching to ${themeLoader.target === "frost" ? "Frost" : "Ledger"} theme`}
        >
          <Wordmark uiVersion={themeLoader.target} size="lg" />
          <div className="theme-loader-bar" aria-hidden="true">
            <span />
          </div>
        </div>
      )}
      {routeAnim && (
        <div
          className={`route-transition${
            routeAnim.leaving ? " is-leaving" : ""
          }`}
          aria-hidden="true"
        >
          <Wordmark uiVersion={uiVersion} />
          <div className="route-transition-bar">
            <span />
          </div>
        </div>
      )}
      {uiVersion === "lusion" && (
        <>
          <div className="lusion-header">
            <div className="lusion-brand-row">
              <button
                type="button"
                className="lusion-brand"
                onClick={glideToHero}
                aria-label="Pixlist — back to studio hero"
              >
                PIXLIST
              </button>
              <span className="lusion-stage-readout" aria-hidden="true">
                {["01 / STUDIO", "02 / CREATE", "03 / ARCHIVE"][effectiveStage]}
              </span>
            </div>
            <div className="lusion-header-actions">
              <div
                className="ui-version-toggle"
                role="group"
                aria-label="Interface version"
              >
                <button
                  type="button"
                  aria-pressed={false}
                  onClick={() => handleSetUiVersion("frost")}
                >
                  Frost
                </button>
                <button
                  type="button"
                  className="is-active"
                  aria-pressed={true}
                  onClick={() => handleSetUiVersion("lusion")}
                >
                  Lusion
                </button>
              </div>
              <LusionPillButton variant="dark" onClick={glideToStudio}>
                Create
              </LusionPillButton>
              <LusionPillButton variant="light" onClick={glideToArchive}>
                Archive
              </LusionPillButton>
              <LusionPillButton
                variant="light"
                onClick={() => setLusionMenuOpen(true)}
              >
                Menu ••
              </LusionPillButton>
            </div>
          </div>
          <nav className="lusion-dotrail" aria-label="Stages">
            <button
              type="button"
              className={effectiveStage === 0 ? "is-active" : ""}
              onClick={glideToHero}
              aria-label="Stage 01 Studio"
              aria-current={effectiveStage === 0}
            >
              01
            </button>
            <button
              type="button"
              className={effectiveStage === 1 ? "is-active" : ""}
              onClick={glideToStudio}
              aria-label="Stage 02 Create Listing"
              aria-current={effectiveStage === 1}
            >
              02
            </button>
            <button
              type="button"
              className={effectiveStage === 2 ? "is-active" : ""}
              onClick={glideToArchive}
              aria-label="Stage 03 Archive"
              aria-current={effectiveStage === 2}
            >
              03
            </button>
          </nav>
          {lusionMenuOpen && (
            <LusionMenu
              onClose={() => setLusionMenuOpen(false)}
              uiVersion={uiVersion}
              onSetTheme={(next) => {
                setLusionMenuOpen(false);
                handleSetUiVersion(next);
              }}
              onNavigate={glideToSection}
              portfolioValue={menuPortfolioValue}
              draftsCount={history.length}
              recent={history.slice(0, 3).map((item) => ({
                id: item.id,
                title: item.listing.productName || "Untitled product",
                price: formatPrice(item.listing.suggestedPrice) || "No price",
                image: item.imageSrcs[0],
              }))}
              onOpenRecent={(id) => {
                const item = history.find((entry) => entry.id === id);
                setLusionMenuOpen(false);
                if (item) handleOpenSession(item);
              }}
            />
          )}
        </>
      )}
      <div className="app-shell">
        <Sidebar
          view={view}
          onNavigate={handleNavigate}
          onClose={() => setMobileOpen(false)}
          mobileOpen={mobileOpen}
          backendOnline={backendOnline}
          config={config}
          historyCount={history.length}
          uiVersion={uiVersion}
        />

        {mobileOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}

        <div className="app-body">
          <div
            className={`main-shell${navFading ? " is-nav-fading" : ""}${
              routeIncoming ? " is-route-incoming" : ""
            }`}
          >
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="icon-btn mobile-menu"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={17} strokeWidth={2} />
              </button>

              <div className="topbar-copy">
                <div className="breadcrumb">
                  <span>Workspace</span>
                  <span className="breadcrumb-sep">/</span>
                  <span className="breadcrumb-current">{breadcrumb}</span>
                </div>
                {view === "overview" && (
                  <h1 className="page-title">
                    {uiVersion === "lusion" ? (
                      <KineticDecodeText
                        text={pageTitle}
                        className="kinetic-heading text-3xl font-semibold tracking-tight"
                      />
                    ) : (
                      pageTitle
                    )}
                  </h1>
                )}
              </div>
            </div>

            <div className="topbar-actions">
              <div
                className="ui-version-toggle"
                role="group"
                aria-label="Interface version"
              >
                <button
                  type="button"
                  className={uiVersion === "frost" ? "is-active" : ""}
                  aria-pressed={uiVersion === "frost"}
                  title="Frost — icy design"
                  onClick={() => handleSetUiVersion("frost")}
                >
                  Frost
                </button>
                <button
                  type="button"
                  className={uiVersion === "lusion" ? "is-active" : ""}
                  aria-pressed={uiVersion === "lusion"}
                  title="Lusion — sculptural design"
                  onClick={() => handleSetUiVersion("lusion")}
                >
                  Lusion
                </button>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={handleToggleTheme}
                aria-label={
                  theme === "dark"
                    ? "Switch to light theme"
                    : "Switch to dark theme"
                }
                title={
                  theme === "dark"
                    ? "Switch to light theme"
                    : "Switch to dark theme"
                }
              >
                {theme === "dark" ? (
                  <Sun size={17} strokeWidth={2} />
                ) : (
                  <Moon size={17} strokeWidth={2} />
                )}
              </button>

              {isStudio ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleStartOver}
                  disabled={!canReset || isGenerating}
                >
                  <RotateCcw size={13} strokeWidth={2} aria-hidden />
                  <span className="btn-label">Start over</span>
                </button>
              ) : uiVersion === "lusion" ? (
                <LusionPillButton
                  variant="dark"
                  onClick={() => handleNavigate("studio")}
                >
                  Create listing
                </LusionPillButton>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleNavigate("studio")}
                >
                  <Sparkles size={13} strokeWidth={2} aria-hidden />
                  <span className="btn-label">Create listing</span>
                </button>
              )}
            </div>
          </header>

          <main
            className={
              uiVersion === "lusion" ? "page-content lusion-main" : "page-content"
            }
          >
            {uiVersion === "frost" && (
              <div hidden={view !== "studio"}>{studioContent}</div>
            )}

            <div
              hidden={
                uiVersion === "lusion"
                  ? view === "history"
                  : view !== "overview"
              }
            >
              <Dashboard
                config={config}
                configLoading={configLoading}
                configError={configError}
                backendOnline={backendOnline}
                history={history}
                onStartListing={handleStartListing}
                onOpenListing={handleOpenSession}
                onDeleteListing={handleDeleteListing}
                onViewHistory={() => handleNavigate("history")}
                exportTimings={exportTimings}
                onRetryConfig={refreshStatus}
                uiVersion={uiVersion}
                onQuickDropFile={handleQuickDropFile}
                studioSlot={studioContent}
              />
            </div>

            <div hidden={view !== "history"}>
              <CrystalBanner
                title="Listing history"
                subtitle="Reopen a saved draft and keep refining it."
                kinetic={uiVersion === "lusion"}
              >
                <span className="banner-count">
                  {history.length}{" "}
                  {history.length === 1 ? "draft" : "drafts"} saved
                </span>
              </CrystalBanner>
              <History
                history={history}
                onOpenListing={handleOpenSession}
                onDuplicateListing={handleDuplicateListing}
                onDeleteListing={handleDeleteListing}
                onStartListing={handleStartListing}
                uiVersion={uiVersion}
              />
            </div>
          </main>

          <footer className="page-footer">
            <span>
              <Wordmark uiVersion={uiVersion} variant="inline" />
            </span>
            <span>AI price estimates — verify before publishing</span>
          </footer>
          </div>
        </div>
      </div>
    </ToastProvider>
    </MotionConfig>
  );
}
