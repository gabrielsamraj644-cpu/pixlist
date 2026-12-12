// Quick tests for the price-range bug fix (clean single range everywhere,
// one plain number for autofill).
// Run from the repo root:  node tests/price.test.mjs

import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  formatPrice,
  isCleanPriceRange,
  normalizePriceRange,
  singlePriceNumber,
} from "../frontend/src/price.ts";

let failures = 0;
function check(name, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"} ${name} ${extra}`);
  if (!cond) failures += 1;
}

const MANGLED = "₹35,000 - 43,750 INR - ₹55,000 INR";
const RANGE = "₹35,000 – ₹55,000 INR";

// Display normalisation collapses the mangled triple to ONE clean range.
check("formatPrice: mangled triple -> one range", formatPrice(MANGLED) === RANGE, formatPrice(MANGLED));
check("formatPrice: hyphen range -> en-dash range", formatPrice("₹45,000 - ₹55,000 INR") === "₹45,000 – ₹55,000 INR", formatPrice("₹45,000 - ₹55,000 INR"));
check("formatPrice: single stays single", formatPrice("₹35,000 INR") === "₹35,000 INR", formatPrice("₹35,000 INR"));
check("formatPrice: USD range", formatPrice("$25 - $35 USD") === "$25 – $35 USD", formatPrice("$25 - $35 USD"));

// The Fix replaces the whole value — no splicing into leftovers.
check("fix: single -> clean range", normalizePriceRange("₹35,000 INR") === "₹35,000 – ₹43,750 INR", normalizePriceRange("₹35,000 INR"));
check("fix: mangled -> exactly two amounts", normalizePriceRange(MANGLED) === RANGE && (normalizePriceRange(MANGLED).match(/\d[\d,]*/g) || []).length === 2, normalizePriceRange(MANGLED));
check("fix: USD single", normalizePriceRange("$50 USD") === "$50 – $62.5 USD", normalizePriceRange("$50 USD"));

// Health Check clean-range detection.
check("isCleanPriceRange: clean pass", isCleanPriceRange(RANGE) === true);
check("isCleanPriceRange: mangled warns", isCleanPriceRange(MANGLED) === false);
check("isCleanPriceRange: single warns", isCleanPriceRange("₹35,000 INR") === false);

// Autofill sends ONE plain number (upper end / the price itself).
check("singlePriceNumber: mangled -> upper end", singlePriceNumber(MANGLED) === "55000", singlePriceNumber(MANGLED));
check("singlePriceNumber: range -> upper end", singlePriceNumber(RANGE) === "55000", singlePriceNumber(RANGE));
check("singlePriceNumber: single -> itself", singlePriceNumber("$50 USD") === "50", singlePriceNumber("$50 USD"));
check("singlePriceNumber: decimals kept", singlePriceNumber("$24.99 USD") === "24.99", singlePriceNumber("$24.99 USD"));

// Extension fill-core agrees (actual OLX/Facebook price-field value).
const coreSrc = readFileSync(new URL("../extension/fill-core.js", import.meta.url), "utf8");
const sandbox = { window: {}, document: {}, console };
vm.createContext(sandbox);
vm.runInContext(coreSrc, sandbox);
const core = sandbox.window.__pixlistFillCore;
check("extension maxPriceNumber: mangled -> 55000", core.maxPriceNumber(MANGLED) === "55000", core.maxPriceNumber(MANGLED));
check("extension maxPriceNumber: range -> upper end", core.maxPriceNumber(RANGE) === "55000", core.maxPriceNumber(RANGE));
check("extension maxPriceNumber: decimals kept", core.maxPriceNumber("$24.99 USD") === "24.99", core.maxPriceNumber("$24.99 USD"));
check("extension maxPriceNumber: empty -> empty", core.maxPriceNumber("") === "");

console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
