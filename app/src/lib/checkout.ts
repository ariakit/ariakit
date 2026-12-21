/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
// oxlint-disable-next-line no-named-as-default
import Stripe from "stripe";
import { purchase, seat, team } from "./db-schema.ts";
import type { CheckoutMetadata } from "./fulfillment.ts";
import type { License } from "./license.ts";
import type { Offer } from "./offer.ts";
import { getPrice, getPromotion } from "./offer.ts";
import { CHECKOUT_RETURN_PATH } from "./paths.ts";

type AnyDatabase = BaseSQLiteDatabase<"async", unknown>;

async function hasPersonalLicense(database: AnyDatabase, userId: string) {
  const row = await database
    .select({ id: purchase.id })
    .from(purchase)
    .where(
      and(
        eq(purchase.userId, userId),
        eq(purchase.license, "personal"),
        eq(purchase.status, "active"),
      ),
    )
    .get();
  return !!row;
}

/**
 * The Stripe customer of the last purchase of a person, so that the invoices
 * and the billing page of a person are in one place.
 */
export async function getCustomerId(database: AnyDatabase, userId: string) {
  const row = await database
    .select({ id: purchase.stripeCustomerId })
    .from(purchase)
    .where(
      and(
        eq(purchase.userId, userId),
        eq(purchase.stripeAccount, "fz-llc"),
        isNotNull(purchase.stripeCustomerId),
      ),
    )
    .orderBy(desc(purchase.createdAt))
    .get();
  return row?.id ?? null;
}

export interface StartCheckoutParams {
  database: AnyDatabase;
  stripe: Stripe;
  user: { id: string; email: string };
  license: License;
  country: string | null;
  /** The code of a promotion, from the link that the buyer opened. */
  code: string | null;
  /** The origin of the site, which differs for each preview. */
  origin: string;
}

export type StartCheckoutResult =
  | { ok: true; clientSecret: string; offer: Offer }
  | { ok: false; error: "owned" | "unavailable" | "stripe" };

/**
 * Starts a Checkout Session for a license, with its price for the country of
 * the buyer and the best promotion that the buyer can use. Stripe adds the tax,
 * and the buyer pays in the form of `ui_mode: "form"` on our page.
 */
export async function startCheckout({
  database,
  stripe,
  user,
  license,
  country,
  code,
  origin,
}: StartCheckoutParams): Promise<StartCheckoutResult> {
  // A person needs one personal license. Teams can be more than one.
  if (license === "personal" && (await hasPersonalLicense(database, user.id))) {
    return { ok: false, error: "owned" };
  }
  const [found, promotion, customerId] = await Promise.all([
    getPrice(database, { license, country }),
    getPromotion(database, { license, userId: user.id, code }),
    getCustomerId(database, user.id),
  ]);
  if (!found) return { ok: false, error: "unavailable" };

  const create = (withPromotion: boolean) => {
    const applied = withPromotion ? promotion : null;
    const metadata: CheckoutMetadata = {
      user_id: user.id,
      license,
      ...(applied && { promotion_id: applied.id }),
    };
    return stripe.checkout.sessions.create({
      ui_mode: "form",
      mode: "payment",
      line_items: [{ price: found.stripePriceId, quantity: 1 }],
      ...(applied && {
        discounts: [{ promotion_code: applied.stripePromotionCodeId }],
      }),
      automatic_tax: { enabled: true },
      tax_id_collection: { enabled: true },
      invoice_creation: { enabled: true },
      ...(customerId
        ? {
            customer: customerId,
            customer_update: { name: "auto", address: "auto" },
          }
        : { customer_creation: "always", customer_email: user.email }),
      metadata: { ...metadata },
      payment_intent_data: { metadata: { ...metadata } },
      // Stripe writes the id of the session in place of the braces, so this is
      // not a URL object, which would encode them.
      return_url: `${origin}${CHECKOUT_RETURN_PATH}?session_id={CHECKOUT_SESSION_ID}`,
    });
  };

  let session: Stripe.Checkout.Session;
  let applied = !!promotion;
  try {
    try {
      session = await create(applied);
    } catch (error) {
      // Stripe refuses a promotion that ended or reached its limit there, such
      // as one that staff turned off in Stripe's dashboard. That error names no
      // parameter (`promotion_code_inactive`), so any refusal tries once more
      // without the promotion. The buyer then pays the price, and the page
      // shows the amount of this session.
      const refused = error instanceof Stripe.errors.StripeInvalidRequestError;
      if (!applied || !refused) throw error;
      // Staff can then end the promotion in the dashboard too.
      console.warn("Stripe refused a promotion", promotion?.id, error);
      applied = false;
      session = await create(false);
    }
  } catch (error) {
    console.error("Stripe refused a Checkout Session", error);
    return { ok: false, error: "stripe" };
  }
  if (!session.client_secret) {
    console.error("A Checkout Session has no client secret", session.id);
    return { ok: false, error: "stripe" };
  }

  const discount = session.total_details?.amount_discount ?? 0;
  return {
    ok: true,
    clientSecret: session.client_secret,
    offer: {
      license,
      currency: found.currency,
      amount: found.amount,
      total: (session.amount_subtotal ?? found.amount) - discount,
      promotion:
        applied && promotion
          ? {
              percentOff: promotion.percentOff,
              expiresAt: promotion.expiresAt?.getTime() ?? null,
              remaining:
                promotion.maxRedemptions == null
                  ? null
                  : promotion.maxRedemptions - promotion.redemptions,
            }
          : null,
    },
  };
}

/** What the account page shows about Ariakit Plus. */
export interface PlusAccount {
  /** An active personal license. */
  personal: boolean;
  /** The active teams of the person, with a seat or as the owner. */
  teams: { id: string; name: string; owner: boolean; seat: boolean }[];
  /** A Stripe customer with invoices. */
  billing: boolean;
}

export async function getPlusAccount(
  database: AnyDatabase,
  userId: string,
): Promise<PlusAccount> {
  const [personal, teams, customerId] = await Promise.all([
    hasPersonalLicense(database, userId),
    database
      .select({
        id: team.id,
        name: team.name,
        owner: sql<boolean>`${team.ownerId} = ${userId}`.mapWith(Boolean),
        seat: sql<boolean>`exists (
          select 1 from ${seat}
          where ${seat.teamId} = ${team.id} and ${seat.userId} = ${userId}
        )`.mapWith(Boolean),
      })
      .from(team)
      .innerJoin(purchase, eq(purchase.id, team.purchaseId))
      .where(
        and(
          eq(purchase.status, "active"),
          // Each side reads an index, so this reads the teams of the person
          // and not all of them.
          sql`(${team.ownerId} = ${userId} or ${team.id} in (
            select ${seat.teamId} from ${seat} where ${seat.userId} = ${userId}
          ))`,
        ),
      )
      .orderBy(team.createdAt),
    getCustomerId(database, userId),
  ]);
  return { personal, teams, billing: !!customerId };
}
