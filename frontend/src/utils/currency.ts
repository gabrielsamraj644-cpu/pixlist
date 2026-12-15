export type CurrencyCode = "INR" | "USD";

const USD_TO_INR = 84;

export function formatNumber(amount: number, currency: CurrencyCode): string {
  return Math.round(amount).toLocaleString(currency === "INR" ? "en-IN" : "en-US");
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const symbol = currency === "INR" ? "₹" : "$";
  return `${symbol}${formatNumber(amount, currency)}`;
}

export function formatPriceRange(
  min: number,
  max: number,
  currency: CurrencyCode
): string {
  return `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
}

export function normalizeListingPrice(
  rawPrice: string,
  targetCurrency: CurrencyCode = "INR"
): {
  displayRange: string;
  numericMidpoint: number;
  numericMin: number;
  numericMax: number;
  currency: CurrencyCode;
} {
  const looksLikeUsd =
    /\$|\bUSD\b/i.test(rawPrice) && !/₹|\bINR\b/i.test(rawPrice);

  const matches = rawPrice.replace(/,/g, "").match(/\d+(\.\d+)?/g);
  let nums = matches ? matches.map(Number).filter((n) => !Number.isNaN(n)) : [];

  if (nums.length === 0) {
    nums = targetCurrency === "INR" ? [4200, 5200] : [50, 62];
  }

  if (looksLikeUsd && targetCurrency === "INR") {
    nums = nums.map((n) => Math.max(100, Math.round((n * USD_TO_INR) / 50) * 50));
  } else if (!looksLikeUsd && targetCurrency === "USD" && nums[0] > 500) {
    nums = nums.map((n) => Math.max(1, Math.round(n / USD_TO_INR)));
  }

  const min = nums[0];
  const max = nums.length > 1 ? nums[1] : nums[0];
  const midpoint =
    targetCurrency === "INR"
      ? Math.round((min + max) / 2 / 50) * 50
      : Math.round((min + max) / 2);

  return {
    displayRange:
      min === max
        ? formatMoney(min, targetCurrency)
        : formatPriceRange(min, max, targetCurrency),
    numericMidpoint: midpoint,
    numericMin: min,
    numericMax: max,
    currency: targetCurrency,
  };
}
