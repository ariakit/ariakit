/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, asc, eq, isNull } from "drizzle-orm";
import type Stripe from "stripe";
import { getPlusPriceKey } from "../../app/src/lib/price-key.ts";
import type { ChangeParams, ChangeResult } from "./change-log.ts";
import { UUID, cleanReason, saveChange, wasSent } from "./change-log.ts";
import type { Database } from "./database.ts";
import { isCurrency, parseAmount } from "./money.ts";
import { licenses, price } from "./schema.ts";
import type { License } from "./stripe.ts";
import { getProductId } from "./stripe.ts";

export type Price = typeof price.$inferSelect;

export function isLicense(value: string): value is License {
  return (licenses as readonly string[]).includes(value);
}

/** Each price, by license, currency, and country. */
export function listPrices(database: Database) {
  // SQLite puts an empty country first, so the price for all other countries
  // leads its currency.
  return database
    .select()
    .from(price)
    .orderBy(asc(price.license), asc(price.currency), asc(price.country));
}

export interface SetPriceParams extends ChangeParams {
  /** A value that the form brings, so a second send creates one price. */
  changeId: string;
  license: string;
  currency: string;
  /** Two letters, or empty for all countries with no price of their own. */
  country: string;
  /** The amount without tax, as staff wrote it, such as `297`. */
  amount: string;
}

/**
 * Sets the price of a license in a currency, or in one country. A new amount is
 * a new price in Stripe that takes the lookup key of the old one, and the old
 * one stops selling. D1 then keeps the new price with its log entry.
 */
export async function setPrice(
  database: Database,
  stripe: Stripe | null,
  params: SetPriceParams,
): Promise<ChangeResult> {
  const { changeId, license, currency, staffEmail } = params;
  const reason = cleanReason(params.reason);
  if (!reason) return { ok: false, error: "reason" };
  if (!stripe) return { ok: false, error: "stripeKey" };
  if (!UUID.test(changeId)) return { ok: false, error: "form" };
  if (!isLicense(license)) return { ok: false, error: "form" };
  if (!isCurrency(currency)) return { ok: false, error: "form" };
  const country = params.country.trim().toUpperCase() || null;
  if (country && !/^[A-Z]{2}$/.test(country)) {
    return { ok: false, error: "country" };
  }
  const amount = parseAmount(params.amount, currency);
  if (!amount) return { ok: false, error: "amount" };
  const existing = await database
    .select()
    .from(price)
    .where(
      and(
        eq(price.license, license),
        eq(price.currency, currency),
        country ? eq(price.country, country) : isNull(price.country),
      ),
    )
    .get();
  // A form sent again after its own change reads its new price, so its key is
  // new, and Stripe would make a second price. This check comes after the read
  // above, so a send that finished before that read shows here too.
  if (await wasSent(database, changeId)) return { ok: false, error: "sent" };
  if (existing?.amount === amount) return { ok: false, error: "unchanged" };

  let productId: string;
  let created: Stripe.Price;
  try {
    productId = await getProductId(stripe, license);
    created = await stripe.prices.create(
      {
        product: productId,
        currency,
        unit_amount: amount,
        // The amount is without tax, and Stripe Tax adds it at the checkout.
        tax_behavior: "exclusive",
        lookup_key: getPlusPriceKey({
          type: license,
          currency,
          countryCode: country ?? undefined,
        }),
        transfer_lookup_key: true,
      },
      // The key also names the price that this form read. After another
      // change, the same form gets a new price, and not the answer to its
      // first send, which a lost race turned off.
      { idempotencyKey: `${changeId}-${existing?.stripePriceId ?? "new"}` },
    );
  } catch (error) {
    console.error("Stripe refused a price", error);
    return { ok: false, error: "stripe" };
  }

  const id = existing?.id ?? changeId;
  const values = {
    amount,
    stripePriceId: created.id,
    stripeProductId: productId,
  };
  const changed = await saveChange(
    database,
    existing
      ? database
          .update(price)
          .set(values)
          // The price that this change read, so a race leaves one winner.
          .where(
            and(
              eq(price.id, existing.id),
              eq(price.stripePriceId, existing.stripePriceId),
            ),
          )
      : database
          .insert(price)
          .values({ id, license, currency, country, ...values })
          .onConflictDoNothing(),
    {
      id: changeId,
      action: "price",
      staffEmail,
      reason,
      priceId: id,
      amount,
      currency,
    },
  );
  if (!changed) {
    // Another change won the race. It can be the other send of this form, which
    // may have read another price and so made another one in Stripe.
    const sent = await wasSent(database, changeId);
    const kept = await database
      .select({ id: price.id })
      .from(price)
      .where(eq(price.stripePriceId, created.id))
      .get();
    // A price that no row holds must not sell.
    if (!kept) {
      await stripe.prices
        .update(created.id, { active: false })
        .catch((error: unknown) => {
          console.error("Stripe kept a price active", error);
        });
    }
    return { ok: false, error: sent ? "sent" : "unchanged" };
  }

  if (existing) {
    // The checkout reads the price from D1, so an old price that stays active
    // in Stripe sells nothing. This only keeps the list in Stripe clean.
    await stripe.prices
      .update(existing.stripePriceId, { active: false })
      .catch((error: unknown) => {
        console.error("Stripe kept an old price active", error);
      });
  }
  return { ok: true };
}
