/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, asc, desc, eq, gt, isNull, or } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { price, promotion } from "./db-schema.ts";
import type { License } from "./license.ts";
import type { Currency } from "./money.ts";

/**
 * The countries whose currency is the euro. Bulgaria uses it since 2026.
 * https://en.wikipedia.org/wiki/Euro#Users
 */
const euroCountries = new Set([
  "AD",
  "AT",
  "BE",
  "BG",
  "CY",
  "DE",
  "EE",
  "ES",
  "FI",
  "FR",
  "GR",
  "HR",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MC",
  "ME",
  "MT",
  "NL",
  "PT",
  "SI",
  "SK",
  "SM",
  "VA",
  "XK",
]);

/**
 * Returns the country of a request, in uppercase, as Cloudflare writes it in
 * `CF-IPCountry`. Cloudflare writes `XX` for an unknown country and `T1` for
 * Tor, and these have no price of their own.
 */
export function getCountry(request: Request) {
  const country = request.headers.get("cf-ipcountry")?.toUpperCase();
  if (!country) return null;
  if (!/^[A-Z]{2}$/.test(country)) return null;
  if (country === "XX") return null;
  return country;
}

/** The currency of the prices for a country. */
export function getCurrency(country: string | null): Currency {
  if (country === "GB") return "gbp";
  if (country === "IN") return "inr";
  if (country && euroCountries.has(country)) return "eur";
  return "usd";
}

export interface GetPriceParams {
  license: License;
  country: string | null;
}

/**
 * Returns the price of a license for a country: the price of that country, in
 * its currency before any other, then the price of the currency for all other
 * countries, then the dollar price for all other countries. The dashboard saves
 * a country price in any currency, such as dollars for India, and Stripe shows
 * a price in another currency in the local currency of the buyer.
 */
export async function getPrice<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  { license, country }: GetPriceParams,
) {
  const currency = getCurrency(country);
  const candidates = [
    and(eq(price.currency, currency), isNull(price.country)),
    and(eq(price.currency, "usd"), isNull(price.country)),
  ];
  if (country) {
    candidates.push(eq(price.country, country));
  }
  const rows = await database
    .select()
    .from(price)
    .where(and(eq(price.license, license), or(...candidates)));
  const rank = (row: (typeof rows)[number]) => {
    if (row.country) return row.currency === currency ? 0 : 1;
    return row.currency === currency ? 2 : 3;
  };
  return rows.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

export interface GetPromotionParams {
  license: License;
  /** The account of the buyer, for a promotion for that account only. */
  userId?: string | null;
  /** The code in the link that the buyer opened, in any case. */
  code?: string | null;
  now?: Date;
}

/**
 * Returns the best promotion that a buyer can use for a license: a public one,
 * one for the account of the buyer, or one whose code the buyer has. Of two
 * with the same percentage, the older one wins. Stripe checks the end date and
 * the limit again when it applies the promotion.
 */
export async function getPromotion<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  { license, userId, code, now = new Date() }: GetPromotionParams,
) {
  const upperCode = code?.trim().toUpperCase();
  const audience = [and(isNull(promotion.userId), isNull(promotion.code))];
  if (userId) {
    audience.push(eq(promotion.userId, userId));
  }
  if (upperCode) {
    audience.push(eq(promotion.code, upperCode));
  }
  const row = await database
    .select()
    .from(promotion)
    .where(
      and(
        or(...audience),
        or(isNull(promotion.license), eq(promotion.license, license)),
        or(isNull(promotion.expiresAt), gt(promotion.expiresAt, now)),
        or(
          isNull(promotion.maxRedemptions),
          gt(promotion.maxRedemptions, promotion.redemptions),
        ),
      ),
    )
    .orderBy(desc(promotion.percentOff), asc(promotion.createdAt))
    .limit(1)
    .get();
  return row ?? null;
}

/**
 * The amount after a percentage off, rounded to the nearest unit, as Stripe
 * rounds a coupon. Stripe computes the amount that the buyer pays, so this is
 * only for the page.
 */
export function applyPercentOff(amount: number, percentOff: number) {
  return amount - Math.round((amount * percentOff) / 100);
}

/** What a page shows for a license before the payment. */
export interface Offer {
  license: License;
  currency: string;
  /** The price without tax, in the smallest unit of the currency. */
  amount: number;
  /** What a personal license of the buyer takes off the price of a team. */
  credit: number;
  /** The amount after the credit and then the promotion, without tax. */
  total: number;
  promotion: OfferPromotion | null;
}

/** What a page says about a promotion. */
export interface OfferPromotion {
  /** The same for both licenses when one promotion is for both. */
  id: string;
  percentOff: number;
  /** Whom it is for: everybody, a person with its code, or one account. */
  source: "sale" | "code" | "account";
  code: string | null;
  /** In milliseconds. */
  endsAt: number | null;
  /** The purchases that can still use it, when it has a limit. */
  left: number | null;
}

/** The parts of a promotion that a buyer may see. */
export function getOfferPromotion(
  row: typeof promotion.$inferSelect,
): OfferPromotion {
  const { id, percentOff, code, expiresAt, maxRedemptions, redemptions } = row;
  return {
    id,
    percentOff,
    source: row.userId ? "account" : code ? "code" : "sale",
    code,
    endsAt: expiresAt?.getTime() ?? null,
    left: maxRedemptions == null ? null : maxRedemptions - redemptions,
  };
}

export interface GetOfferParams extends GetPromotionParams {
  country: string | null;
}

/**
 * Returns what a buyer pays for a license, or `null` when the license has no
 * price yet. Only the checkout knows the credit of a buyer, so this has none.
 */
export async function getOffer<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  params: GetOfferParams,
): Promise<Offer | null> {
  const [found, best] = await Promise.all([
    getPrice(database, params),
    getPromotion(database, params),
  ]);
  if (!found) return null;
  return {
    license: params.license,
    currency: found.currency,
    amount: found.amount,
    credit: 0,
    total: best ? applyPercentOff(found.amount, best.percentOff) : found.amount,
    promotion: best && getOfferPromotion(best),
  };
}

/**
 * Why the code in a link takes nothing off, or `null` when it works for at
 * least one license. A better promotion can still take its place.
 */
export async function getCodeProblem<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  code: string,
  now = new Date(),
): Promise<"ended" | "unknown" | null> {
  const row = await database
    .select()
    .from(promotion)
    .where(eq(promotion.code, code.trim().toUpperCase()))
    .get();
  if (!row) return "unknown";
  if (row.expiresAt && row.expiresAt <= now) return "ended";
  const { left } = getOfferPromotion(row);
  return left != null && left <= 0 ? "ended" : null;
}
