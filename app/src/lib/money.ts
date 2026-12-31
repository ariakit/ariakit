/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/** The currencies that Plus sells in, as Stripe writes them. */
export const currencies = ["usd", "eur", "gbp", "inr"] as const;

export type Currency = (typeof currencies)[number];

export function isCurrency(value: string): value is Currency {
  return (currencies as readonly string[]).includes(value);
}

// Stripe counts these in whole units, such as yen, and all others in
// hundredths. The purchases of the legacy account can be in any currency.
// https://docs.stripe.com/currencies#zero-decimal
const zeroDecimalCurrencies = new Set([
  "bif",
  "clp",
  "djf",
  "gnf",
  "jpy",
  "kmf",
  "krw",
  "mga",
  "pyg",
  "rwf",
  "vnd",
  "vuv",
  "xaf",
  "xof",
  "xpf",
]);

// These have no fractions, but Stripe still counts them in hundredths, so 5 UGX
// is 500. Stripe cannot charge a fraction of them.
// https://docs.stripe.com/currencies#special-cases
const wholeHundredthCurrencies = new Set(["isk", "ugx"]);

function getDecimals(currency: string) {
  return zeroDecimalCurrencies.has(currency.toLowerCase()) ? 0 : 2;
}

/** The decimals that people write, which Stripe can count in more. */
function getShownDecimals(currency: string) {
  if (wholeHundredthCurrencies.has(currency.toLowerCase())) return 0;
  return getDecimals(currency);
}

/**
 * Reads an amount that staff wrote, such as `297`, `148.50`, or `9,700`, in the
 * smallest unit of the currency, as Stripe counts it. A comma only separates
 * thousands, so `148,50` is not an amount. Returns `null` for anything else,
 * and for zero.
 */
export function parseAmount(text: string, currency: string) {
  const decimals = getDecimals(currency);
  const match = text.trim().match(/^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/);
  if (!match) return null;
  const whole = (match[1] ?? "").replaceAll(",", "");
  const fraction = match[2] ?? "";
  if (whole.length > 9) return null;
  if (fraction.length > getShownDecimals(currency)) return null;
  const amount =
    Number(whole) * 10 ** decimals + Number(fraction.padEnd(decimals, "0"));
  return amount > 0 ? amount : null;
}

/**
 * An amount in the smallest unit of its currency, as staff can write it in a
 * form, such as `9,700.00`.
 */
export function formatNumber(amount: number, currency: string) {
  const shown = getShownDecimals(currency);
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: shown,
    maximumFractionDigits: shown,
  }).format(amount / 10 ** getDecimals(currency));
}

/** An amount in the smallest unit of its currency, such as `€699.00`. */
export function formatAmount(amount: number, currency: string) {
  const shown = getShownDecimals(currency);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: shown,
    maximumFractionDigits: shown,
  }).format(amount / 10 ** getDecimals(currency));
}

/**
 * An amount for a price on the site, in whole units and rounded up, such as
 * `€699`. The checkout of Stripe shows the exact amount.
 */
export function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", getPriceFormat(currency)).format(
    toWholePrice(amount, currency),
  );
}

/** The number that `formatPrice` shows. */
export function toWholePrice(amount: number, currency: string) {
  return Math.ceil(amount / 10 ** getDecimals(currency));
}

/** The format of `formatPrice`, for a component that animates the number. */
export function getPriceFormat(currency: string) {
  return {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: 0,
  } as const;
}
