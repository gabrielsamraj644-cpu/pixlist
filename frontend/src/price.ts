/**
 * Price-string helpers for Pixlist.
 *
 * AI estimates arrive in many shapes ("₹35,000 INR", "₹35,000 - ₹55,000 INR",
 * sometimes mangled triples like "₹35,000 - 43,750 INR - ₹55,000 INR").
 * These helpers collapse any of them to ONE clean form:
 *   range:  "₹MIN – ₹MAX INR"   (en dash, symbol on both ends, code at end)
 *   single: "₹N INR"            (display only — never silently widened)
 * `normalizePriceRange` is the Health Check "Fix this" action: it replaces
 * the whole value, synthesising a range (n … n×1.25) only from a single
 * price. `singlePriceNumber` gives autofill one number (the upper end).
 */

export interface PriceCurrency {
  symbol: string;
  code: string;
  locale: string;
}

const NUMBER_PATTERN = /\d[\d,]*(?:\.\d+)?/g;

export function parsePriceNumbers(text: string): number[] {
  return [...(text ?? "").matchAll(NUMBER_PATTERN)]
    .map((match) => parseFloat(match[0].replace(/,/g, "")))
    .filter((value) => Number.isFinite(value) && value > 0);
}

export function detectPriceCurrency(text: string): PriceCurrency | null {
  const value = text ?? "";
  if (/₹|\binr\b|\brs\.?\b/i.test(value))
    return { symbol: "₹", code: "INR", locale: "en-IN" };
  if (/€|\beur\b/i.test(value))
    return { symbol: "€", code: "EUR", locale: "en-US" };
  if (/£|\bgbp\b/i.test(value))
    return { symbol: "£", code: "GBP", locale: "en-US" };
  if (/a\$|\baud\b/i.test(value))
    return { symbol: "A$", code: "AUD", locale: "en-US" };
  if (/c\$|\bcad\b/i.test(value))
    return { symbol: "C$", code: "CAD", locale: "en-US" };
  if (/s\$|\bsgd\b/i.test(value))
    return { symbol: "S$", code: "SGD", locale: "en-US" };
  if (/\baed\b/i.test(value))
    return { symbol: "AED ", code: "", locale: "en-US" };
  if (/\$|\busd\b/i.test(value))
    return { symbol: "$", code: "USD", locale: "en-US" };
  return null;
}

function formatAmount(value: number, locale: string): string {
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
  });
}

function composeRange(
  min: number,
  max: number,
  currency: PriceCurrency | null,
): string {
  const locale = currency?.locale ?? "en-IN";
  const prefix = currency?.symbol ?? "";
  const suffix = currency?.code ? ` ${currency.code}` : "";
  return `${prefix}${formatAmount(min, locale)} – ${prefix}${formatAmount(max, locale)}${suffix}`;
}

function composeSingle(value: number, currency: PriceCurrency | null): string {
  const locale = currency?.locale ?? "en-IN";
  const prefix = currency?.symbol ?? "";
  const suffix = currency?.code ? ` ${currency.code}` : "";
  return `${prefix}${formatAmount(value, locale)}${suffix}`;
}

/**
 * Display normalisation: a range (or mangled multi-number string) collapses
 * to one clean "₹MIN – ₹MAX INR"; a single price stays single.
 */
export function formatPrice(text: string): string {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return "";
  const numbers = parsePriceNumbers(trimmed);
  if (numbers.length === 0) return trimmed;
  const currency = detectPriceCurrency(trimmed);
  if (numbers.length === 1) return composeSingle(numbers[0], currency);
  return composeRange(
    Math.min(...numbers),
    Math.max(...numbers),
    currency,
  );
}

/**
 * The price-range Fix: replace the whole value with ONE clean range.
 * Two or more numbers collapse to min–max; a single number becomes
 * n … n×1.25 (the previous fix's intent, without splicing into leftovers).
 */
export function normalizePriceRange(text: string): string {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return "";
  const numbers = parsePriceNumbers(trimmed);
  if (numbers.length === 0) return trimmed;
  const currency = detectPriceCurrency(trimmed);
  if (numbers.length === 1) {
    return composeRange(numbers[0], numbers[0] * 1.25, currency);
  }
  return composeRange(
    Math.min(...numbers),
    Math.max(...numbers),
    currency,
  );
}

/** True only for exactly one clean "number – number" pair (no extras). */
export function isCleanPriceRange(text: string): boolean {
  const matches = [...(text ?? "").matchAll(NUMBER_PATTERN)];
  if (matches.length !== 2) return false;
  const first = matches[0];
  const second = matches[1];
  const between = (text ?? "").slice(
    (first.index ?? 0) + first[0].length,
    second.index ?? 0,
  );
  return /[-–—]|\bto\b/i.test(between);
}

/** One plain number for autofill price fields: the upper end, else the price. */
export function singlePriceNumber(text: string): string {
  const numbers = parsePriceNumbers(text ?? "");
  if (numbers.length === 0) return "";
  const value = Math.round(Math.max(...numbers) * 100) / 100;
  return String(value);
}
