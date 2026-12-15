import { useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { EASE_OUT_EXPO, EASE_SPRING, MOTION } from "../motion";
import { useCountUp } from "../useCountUp";
import { PixlistLogo } from "./PixlistLogo";

/**
 * Hidden preview page (/motion-check): replays every app animation on
 * demand. Presentation only — no app state is touched. Framer's
 * reducedMotion="user" disables transform animations for reduced-motion
 * users (opacity fades remain).
 */

const sectionStyle: React.CSSProperties = {
  border: "1.5px solid var(--line-strong)",
  borderRadius: 10,
  padding: 18,
  background: "var(--surface)",
  marginBottom: 16,
};

const miniCardStyle: React.CSSProperties = {
  border: "1.5px solid var(--ink)",
  borderRadius: 8,
  padding: "12px 14px",
  background: "var(--surface)",
  boxShadow: "4px 4px 0 var(--hard)",
  fontWeight: 700,
};

function GenHealth({ runKey }: { runKey: number }) {
  const score = useCountUp(88, MOTION.countUp, 0);
  return (
    <div key={runKey}>
      <div style={{ fontWeight: 800, fontSize: 20 }}>{score}/100</div>
      <div
        style={{
          height: 12,
          border: "1.5px solid var(--ink)",
          borderRadius: 4,
          overflow: "hidden",
          background: "var(--surface-soft)",
          marginTop: 6,
        }}
      >
        <motion.div
          style={{
            height: "100%",
            width: "100%",
            background: "var(--success)",
            transformOrigin: "left center",
          }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 0.88 }}
          transition={{ duration: MOTION.countUp / 1000, ease: EASE_OUT_EXPO }}
        />
      </div>
    </div>
  );
}

export default function MotionCheck({
  uiVersion: _uiVersion = "frost",
}: {
  uiVersion?: "frost" | "lusion";
}) {
  const [runEntrance, setRunEntrance] = useState(0);
  const [navActive, setNavActive] = useState(0);
  const [histItems, setHistItems] = useState([
    { id: "a", title: "Dell gaming laptop" },
    { id: "b", title: "Olive field jacket" },
    { id: "c", title: "Studio headphones" },
    { id: "d", title: "Desk lamp" },
  ]);
  const [countsOn, setCountsOn] = useState(false);
  const score = useCountUp(countsOn ? 94 : 0);
  const price = useCountUp(countsOn ? 55000 : 0);
  const drafts = useCountUp(countsOn ? 7 : 0);
  const [genRun, setGenRun] = useState(0);
  const [fixRows, setFixRows] = useState([
    { id: "title", label: "Title", detail: "Only 11 characters." },
    { id: "price", label: "Price range", detail: "Single-point price." },
  ]);
  const [fixScore, setFixScore] = useState(70);
  const animatedFixScore = useCountUp(fixScore);
  const [showRoute, setShowRoute] = useState(false);
  const [routeLeaving, setRouteLeaving] = useState(false);

  const replayRoute = () => {
    setRouteLeaving(false);
    setShowRoute(true);
    window.setTimeout(() => setRouteLeaving(true), MOTION.routeLeave);
    window.setTimeout(() => setShowRoute(false), MOTION.routeTotal);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        style={{
          maxWidth: 880,
          margin: "0 auto",
          padding: "28px 20px 64px",
          color: "var(--ink)",
          background: "var(--bg)",
          minHeight: "100vh",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <PixlistLogo size={32} variant="auto" showWordmark />
          <a className="btn btn-secondary btn-sm" href="/">
            Back to app
          </a>
        </div>
        <h1 style={{ fontSize: 28, margin: "0 0 6px" }}>Motion check</h1>
        <p style={{ color: "var(--ink-2)", margin: "0 0 22px", fontSize: 15 }}>
          Hidden preview page — every app animation, replayable on demand.
          Ease cubic-bezier(0.22, 1, 0.36, 1); timings in src/motion.ts.
        </p>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>1 · Page entrances (rise 24px, 60ms stagger, 450ms)</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRunEntrance((v) => v + 1)}>
            Replay
          </button>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginTop: 14 }} key={runEntrance}>
            {[1, 2, 3, 4].map((n, i) => (
              <motion.div
                key={n}
                style={miniCardStyle}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: MOTION.entrance / 1000, delay: i * (MOTION.stagger / 1000), ease: EASE_OUT_EXPO }}
              >
                Card {n}
              </motion.div>
            ))}
          </div>
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>2 · Sidebar indicator glide (300ms)</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, width: 220 }}>
            {["Overview", "Create listing", "History"].map((label, i) => (
              <button
                key={label}
                type="button"
                className={`nav-item${navActive === i ? " is-active" : ""}`}
                onClick={() => setNavActive(i)}
              >
                {navActive === i && (
                  <motion.span
                    layoutId="mc-nav-indicator"
                    className="nav-active-indicator"
                    transition={{ duration: MOTION.navIndicator / 1000, ease: EASE_OUT_EXPO }}
                    aria-hidden
                  />
                )}
                <span className="nav-text">{label}</span>
              </button>
            ))}
          </div>
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>3 · Hover lift 4px / press 0.97</h2>
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            <motion.div
              style={miniCardStyle}
              whileHover={{ y: -4, boxShadow: "8px 8px 0 var(--hard)" }}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: MOTION.hover / 1000, ease: EASE_SPRING }}
            >
              Hover me
            </motion.div>
            <motion.button
              type="button"
              className="btn btn-primary"
              whileTap={{ scale: 0.97 }}
              transition={{ duration: MOTION.press / 1000, ease: EASE_SPRING }}
            >
              Press me
            </motion.button>
          </div>
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>4 · History cards (70ms stagger, delete collapses 300ms)</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
            <AnimatePresence mode="popLayout" initial={false}>
              {histItems.map((item, i) => (
                <motion.div
                  key={item.id}
                  layout
                  style={miniCardStyle}
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: { duration: MOTION.entrance / 1000, delay: Math.min(i * (MOTION.historyStagger / 1000), 0.42), ease: EASE_OUT_EXPO },
                  }}
                  exit={{ opacity: 0, scale: 0.96, height: 0, paddingTop: 0, paddingBottom: 0, transition: { duration: MOTION.historyExit / 1000, ease: EASE_OUT_EXPO } }}
                >
                  <div>{item.title}</div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ marginTop: 8 }}
                    onClick={() => setHistItems((prev) => prev.filter((x) => x.id !== item.id))}
                  >
                    Delete
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: 12 }}
            onClick={() =>
              setHistItems([
                { id: "a", title: "Dell gaming laptop" },
                { id: "b", title: "Olive field jacket" },
                { id: "c", title: "Studio headphones" },
                { id: "d", title: "Desk lamp" },
              ])
            }
          >
            Reset cards
          </button>
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>5 · Count-ups (700ms)</h2>
          <div style={{ display: "flex", gap: 28, fontWeight: 800, fontSize: 20, flexWrap: "wrap" }}>
            <span>Score {score}/100</span>
            <span>₹{price.toLocaleString("en-IN")}</span>
            <span>Drafts {drafts}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 12 }} onClick={() => setCountsOn((v) => !v)}>
            {countsOn ? "Count down" : "Count up"}
          </button>
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>6 · Hero float loop (6s)</h2>
          <motion.div
            style={{ ...miniCardStyle, maxWidth: 340 }}
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: MOTION.heroLoop / 1000, repeat: Infinity, ease: "easeInOut" }}
          >
            <div style={{ fontWeight: 800 }}>Dell gaming laptop</div>
            <div style={{ color: "var(--ink-2)", fontSize: 14 }}>Finished listing floats gently on Overview.</div>
            <div style={{ marginTop: 8, fontWeight: 800 }}>₹35,000 – ₹55,000 · Health 94/100</div>
          </motion.div>
          <p style={{ color: "var(--ink-2)", fontSize: 14 }}>Frost crystals drift/rotate and follow the mouse in the app hero.</p>
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>7 · Generation sequence (scan 900ms → fields → stamp → score)</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setGenRun((v) => v + 1)}>
            Replay generation
          </button>
          <div key={genRun} style={{ marginTop: 14, maxWidth: 460 }}>
            <div style={{ position: "relative", overflow: "hidden", borderRadius: 8, border: "1.5px solid var(--ink)" }}>
              <img src="/hero-product.jpg" alt="Product" style={{ width: "100%", height: 180, objectFit: "cover", display: "block" }} />
              <motion.div
                style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, background: "var(--accent)" }}
                initial={{ y: -6 }}
                animate={{ y: 300 }}
                transition={{ duration: MOTION.scanSweep / 1000, ease: EASE_OUT_EXPO }}
              />
            </div>
            {[
              "Dell Gaming Laptop",
              "A gaming laptop with red backlit keyboard.",
              "Red backlit keyboard · Large touchpad · Dell bezel logo",
            ].map((text, i) => (
              <motion.div
                key={text}
                style={{ marginTop: 10, fontWeight: i === 0 ? 800 : 500, fontSize: i === 0 ? 20 : 15 }}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.95 + i * 0.1, ease: EASE_OUT_EXPO }}
              >
                {text}
              </motion.div>
            ))}
            <motion.div
              style={{ display: "inline-block", marginTop: 12, background: "var(--accent)", color: "#fff", fontWeight: 800, padding: "8px 16px", borderRadius: 6 }}
              initial={{ opacity: 0, scale: 1.3 }}
              animate={{ opacity: 1, scale: [1.3, 0.96, 1] }}
              transition={{ duration: MOTION.priceStamp / 1000, delay: 1.35, ease: EASE_OUT_EXPO }}
            >
              ₹35,000 – ₹65,000
            </motion.div>
            <div style={{ marginTop: 14, maxWidth: 300 }}>
              <GenHealth runKey={genRun} />
            </div>
          </div>
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>8 · Health fix (row resolves, check draws, score ticks)</h2>
          <div style={{ fontWeight: 800, fontSize: 20, marginBottom: 10 }}>Score {animatedFixScore}/100</div>
          <AnimatePresence initial={false}>
            {fixRows.map((row) => (
              <motion.div
                key={row.id}
                layout
                style={{ ...miniCardStyle, marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", position: "relative" }}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24, height: 0, paddingTop: 0, paddingBottom: 0 }}
                transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
              >
                <span>
                  <strong>{row.label}</strong> — {row.detail}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm health-fix-btn"
                  onClick={() => {
                    setFixScore((s) => s + 6);
                    setFixRows((prev) => prev.filter((r) => r.id !== row.id));
                  }}
                >
                  Fix this
                </button>
                <motion.span
                  style={{ position: "absolute", right: 12, top: "50%", translateY: "-50%", color: "var(--success)", lineHeight: 0 }}
                  initial={false}
                  animate={{ opacity: 0 }}
                  exit={{ opacity: 1 }}
                  aria-hidden
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <motion.path d="M4 12.5l5 5L20 6.5" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} exit={{ pathLength: 1 }} transition={{ duration: 0.3 }} />
                  </svg>
                </motion.span>
              </motion.div>
            ))}
          </AnimatePresence>
          {fixRows.length === 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setFixScore(70);
                setFixRows([
                  { id: "title", label: "Title", detail: "Only 11 characters." },
                  { id: "price", label: "Price range", detail: "Single-point price." },
                ]);
              }}
            >
              Reset demo
            </button>
          )}
        </section>

        <section style={sectionStyle}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>9 · Route transition (350ms)</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={replayRoute}>
            Replay route transition
          </button>
          <p style={{ color: "var(--ink-2)", fontSize: 14 }}>The real loader is the branded overlay used on nav clicks in the app.</p>
        </section>
      </div>

      {showRoute && (
        <div
          className={`route-transition${routeLeaving ? " is-leaving" : ""}`}
          aria-hidden="true"
        >
          <PixlistLogo size={32} variant="auto" showWordmark />
          <div className="route-transition-bar">
            <span />
          </div>
        </div>
      )}
    </MotionConfig>
  );
}
