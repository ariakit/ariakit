/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, eq, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
// oxlint-disable-next-line no-named-as-default
import Stripe from "stripe";
import { customer, purchase, seat, team } from "./db-schema.ts";
import type { CheckoutMetadata } from "./fulfillment.ts";
import { getPaymentId } from "./fulfillment.ts";
import type { License } from "./license.ts";
import type { Offer } from "./offer.ts";
import { getPrice, getPromotion } from "./offer.ts";
import { CHECKOUT_PATH, CHECKOUT_RETURN_PATH } from "./paths.ts";
import type { TeamUser, UserInvitation } from "./teams.ts";
import { getUserInvitations } from "./teams.ts";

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

/** The Stripe customer of an account, or `null` before its first checkout. */
export async function getCustomerId(database: AnyDatabase, userId: string) {
  const row = await database
    .select({ id: customer.stripeCustomerId })
    .from(customer)
    .where(eq(customer.userId, userId))
    .get();
  return row?.id ?? null;
}

/**
 * The Stripe customer of an account once a payment of it made a purchase, so
 * that its billing page has an invoice.
 */
export async function getBillingCustomerId(
  database: AnyDatabase,
  userId: string,
) {
  const row = await database
    .select({ id: customer.stripeCustomerId })
    .from(customer)
    .where(
      and(
        eq(customer.userId, userId),
        sql`exists (
          select 1 from ${purchase}
          where ${purchase.stripeAccount} = 'fz-llc'
          and ${purchase.stripeCustomerId} = ${customer.stripeCustomerId}
        )`,
      ),
    )
    .get();
  return row?.id ?? null;
}

interface GetCustomerParams {
  database: AnyDatabase;
  stripe: Stripe;
  user: { id: string; email: string };
}

/** Whether Stripe deleted a customer, such as when staff deleted it there. */
async function isDeletedCustomer(stripe: Stripe, customerId: string) {
  try {
    const found = await stripe.customers.retrieve(customerId);
    return found.deleted === true;
  } catch (error) {
    // Stripe keeps no trace of a customer when all the data of a test account
    // is deleted.
    const missing =
      error instanceof Stripe.errors.StripeInvalidRequestError &&
      error.code === "resource_missing";
    if (missing) return true;
    throw error;
  }
}

/**
 * Returns the Stripe customer of an account, and creates it before the first
 * checkout, or after Stripe deleted the last one. Two checkouts that create one
 * at the same time both use the one that D1 saved first, and the other one
 * stays in Stripe with no payments.
 *
 * This sends no idempotency key of its own, because Stripe repeats the first
 * answer to a key for a day, also a failure. One failure would then stop each
 * checkout of the account for a day.
 */
async function getOrCreateCustomerId({
  database,
  stripe,
  user,
}: GetCustomerParams) {
  const saved = await getCustomerId(database, user.id);
  if (saved && !(await isDeletedCustomer(stripe, saved))) return saved;
  const created = await stripe.customers.create({
    email: user.email,
    metadata: { user_id: user.id },
  });
  if (saved) {
    // Only the deleted one changes, so a new customer that another checkout
    // saved in the same moment stays.
    await database
      .update(customer)
      .set({ stripeCustomerId: created.id })
      .where(
        and(eq(customer.userId, user.id), eq(customer.stripeCustomerId, saved)),
      );
  } else {
    await database
      .insert(customer)
      .values({ userId: user.id, stripeCustomerId: created.id })
      .onConflictDoNothing();
  }
  return (await getCustomerId(database, user.id)) ?? created.id;
}

interface GetCreditParams {
  database: AnyDatabase;
  stripe: Stripe;
  userId: string;
  /** The price of the team. */
  price: { amount: number; currency: string };
}

interface Credit {
  /** The personal purchase that counts toward the team. */
  purchaseId: string;
  /** What it takes off the price of the team, without tax. */
  amount: number;
}

/**
 * How much of the amount of a purchase Stripe did not refund. The charge has
 * the tax and the amount does not, so a refund takes the same share of both.
 */
async function getAmountLeft(
  stripe: Stripe,
  amount: number,
  paymentIntentId: string,
) {
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
    expand: ["latest_charge"],
  });
  const charge = paymentIntent.latest_charge;
  if (!charge || typeof charge === "string") return 0;
  const left = charge.amount - charge.amount_refunded;
  return Math.floor((amount * left) / charge.amount);
}

/**
 * What the personal license of a buyer takes off the price of a team, or `null`
 * without one: the amount that the buyer paid in the same currency. The amount
 * of a purchase stays the same after a partial refund, so this asks Stripe how
 * much of the payment is left. A license that staff gave, or that was free, has
 * no amount. Of two licenses, such as one that staff linked to the account, the
 * one with the most left counts.
 *
 * A purchase of the legacy account does not count yet, because this account
 * cannot read its refunds.
 */
async function getCredit({
  database,
  stripe,
  userId,
  price,
}: GetCreditParams): Promise<Credit | null> {
  const purchases = await database
    .select({
      id: purchase.id,
      amount: purchase.amount,
      paymentIntentId: purchase.stripePaymentId,
    })
    .from(purchase)
    .where(
      and(
        eq(purchase.userId, userId),
        eq(purchase.license, "personal"),
        eq(purchase.status, "active"),
        eq(purchase.stripeAccount, "fz-llc"),
        eq(purchase.currency, price.currency),
      ),
    );
  let credit: Credit | null = null;
  for (const { id, amount, paymentIntentId } of purchases) {
    if (!amount || !paymentIntentId) continue;
    const left = await getAmountLeft(stripe, amount, paymentIntentId);
    if (left <= (credit?.amount ?? 0)) continue;
    credit = { purchaseId: id, amount: left };
  }
  return credit && { ...credit, amount: Math.min(credit.amount, price.amount) };
}

interface HasActivePurchaseParams {
  userId: string;
  purchaseId: string;
}

async function hasActivePurchase(
  database: AnyDatabase,
  { userId, purchaseId }: HasActivePurchaseParams,
) {
  const row = await database
    .select({ id: purchase.id })
    .from(purchase)
    .where(
      and(
        eq(purchase.id, purchaseId),
        eq(purchase.userId, userId),
        eq(purchase.status, "active"),
      ),
    )
    .get();
  return !!row;
}

/** Whether a paid session has its purchase, also one that a refund ended. */
async function hasSessionPurchase(
  database: AnyDatabase,
  session: Stripe.Checkout.Session,
) {
  const row = await database
    .select({ id: purchase.id })
    .from(purchase)
    .where(
      and(
        eq(purchase.stripeAccount, "fz-llc"),
        eq(purchase.stripePaymentId, getPaymentId(session)),
      ),
    )
    .get();
  return !!row;
}

// A bank transfer or a voucher waits for the buyer to send the money, and a
// debit takes days.
const waitingStatuses = new Set<Stripe.PaymentIntent.Status>([
  "processing",
  "requires_action",
]);

type CheckoutConflict = "owned" | "processing" | "replaced";

/**
 * The sessions of a customer that must take one payment together: those for a
 * personal license, or those that count the same personal license toward a
 * team.
 */
interface SessionGroup {
  includes: (session: Stripe.Checkout.Session) => boolean;
  /** Why the group must take no payment, from what D1 has now. */
  getConflict: () => Promise<CheckoutConflict | null>;
}

interface GroupParams {
  database: AnyDatabase;
  stripe: Stripe;
  customerId: string;
  group: SessionGroup;
}

/**
 * Whether a payment of a group is on its way, so the buyer must not pay a
 * second time. An unpaid session can wait for its money, and a paid one waits
 * for the return page or the webhook to give its license.
 */
async function hasPaymentOnItsWay({
  database,
  stripe,
  customerId,
  group,
}: GroupParams) {
  for await (const session of stripe.checkout.sessions.list({
    customer: customerId,
    status: "complete",
    limit: 100,
    expand: ["data.payment_intent"],
  })) {
    if (!group.includes(session)) continue;
    if (session.payment_status !== "unpaid") {
      if (await hasSessionPurchase(database, session)) continue;
      return true;
    }
    const paymentIntent = session.payment_intent;
    if (typeof paymentIntent !== "object" || !paymentIntent) continue;
    if (waitingStatuses.has(paymentIntent.status)) return true;
  }
  return false;
}

/** Expires an open session, and returns whether it is expired now. */
async function expireSession(stripe: Stripe, sessionId: string) {
  try {
    await stripe.checkout.sessions.expire(sessionId);
    return true;
  } catch (error) {
    // Another checkout of the buyer can expire it first, or the buyer can pay
    // it in the same moment.
    const session = await stripe.checkout.sessions
      .retrieve(sessionId)
      .catch(() => null);
    if (session?.status === "expired") return true;
    console.warn("Stripe did not expire a session", sessionId, error);
    return false;
  }
}

/**
 * Expires each open session of a group but the newest, so that a buyer with the
 * checkout on two pages pays once. Two checkouts that start at the same time
 * both keep the same session. Returns the id of that session, or `null` when an
 * older session did not expire, such as one that the buyer paid a moment ago.
 */
async function keepNewestSession({ stripe, customerId, group }: GroupParams) {
  const open: Stripe.Checkout.Session[] = [];
  for await (const session of stripe.checkout.sessions.list({
    customer: customerId,
    status: "open",
    limit: 100,
  })) {
    if (group.includes(session)) {
      open.push(session);
    }
  }
  // Stripe writes `created` in seconds, so the id decides between two sessions
  // of the same second.
  open.sort((a, b) => b.created - a.created || (b.id > a.id ? 1 : -1));
  const [newest, ...older] = open;
  const expired = await Promise.all(
    older.map((session) => expireSession(stripe, session.id)),
  );
  if (!expired.every(Boolean)) return null;
  return newest?.id ?? null;
}

interface GetCheckoutConflictParams extends GroupParams {
  /** The new session, which must not take a payment when this finds one. */
  sessionId: string;
}

/**
 * Why a new session must not take a payment, so that a group has at most one
 * session that can, as the lists of Stripe show them. The checks of complete
 * sessions and of D1 run after the other open sessions expire. A session that
 * completes before that step is then in the list of complete sessions, and one
 * that is still open expires. Staff refund by hand a second payment that gets
 * past this.
 */
async function getCheckoutConflict({
  sessionId,
  ...params
}: GetCheckoutConflictParams): Promise<CheckoutConflict | null> {
  const kept = await keepNewestSession(params);
  // Another page started a checkout in the same moment, and that one stays, or
  // an older session did not expire, such as one that the buyer paid.
  if (kept !== sessionId) return "replaced";
  if (await hasPaymentOnItsWay(params)) return "processing";
  // The return page or the webhook saved a payment of another page.
  return params.group.getConflict();
}

/**
 * The checkout page for a buyer who did not finish the payment of a session,
 * such as one who canceled it on the page of a bank. It keeps the license and
 * the code of the link, so the buyer does not get another license or price.
 */
export function getRetryPath(session: Stripe.Checkout.Session) {
  const params = new URLSearchParams();
  for (const key of ["license", "code"] as const) {
    const value = session.metadata?.[key];
    if (value) {
      params.set(key, value);
    }
  }
  return `${CHECKOUT_PATH}?${params}`;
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
  | {
      ok: false;
      error: CheckoutConflict | "unavailable" | "stripe";
    };

/**
 * Starts a Checkout Session for a license, with its price for the country of
 * the buyer and the best promotion that the buyer can use. A personal license
 * of the buyer first lowers the price of a team, as `getCredit` describes.
 * Stripe adds the tax, and the buyer pays in the form of `ui_mode: "form"` on
 * our page.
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
  const [found, promotion] = await Promise.all([
    getPrice(database, { license, country }),
    getPromotion(database, { license, userId: user.id, code }),
  ]);
  if (!found) return { ok: false, error: "unavailable" };
  const personal = license === "personal";
  let customerId: string;
  let credit: Credit | null;
  try {
    [customerId, credit] = await Promise.all([
      getOrCreateCustomerId({ database, stripe, user }),
      personal
        ? null
        : getCredit({ database, stripe, userId: user.id, price: found }),
    ]);
  } catch (error) {
    // Without an answer about the credit, the buyer must not pay the price.
    console.error("Stripe refused the customer or the credit", error);
    return { ok: false, error: "stripe" };
  }

  const create = (withPromotion: boolean) => {
    const applied = withPromotion ? promotion : null;
    const metadata: CheckoutMetadata = {
      user_id: user.id,
      license,
      ...(applied && { promotion_id: applied.id }),
      ...(credit && { credit_purchase_id: credit.purchaseId }),
      // The other license can use a code that this one cannot. Stripe refuses a
      // value over 500 characters, and no promotion has a code that long.
      ...(code && { code: code.slice(0, 500) }),
    };
    return stripe.checkout.sessions.create({
      ui_mode: "form",
      mode: "payment",
      line_items: [
        credit
          ? {
              // A session takes one discount only, which is for the promotion,
              // so the credit lowers the price itself.
              price_data: {
                product: found.stripeProductId,
                currency: found.currency,
                unit_amount: found.amount - credit.amount,
                // As the prices of the dashboard, which are without tax.
                tax_behavior: "exclusive",
              },
              quantity: 1,
            }
          : { price: found.stripePriceId, quantity: 1 },
      ],
      ...(applied && {
        discounts: [{ promotion_code: applied.stripePromotionCodeId }],
      }),
      automatic_tax: { enabled: true },
      tax_id_collection: { enabled: true },
      invoice_creation: { enabled: true },
      customer: customerId,
      customer_update: { name: "auto", address: "auto" },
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
  let group: SessionGroup | null = null;
  if (personal) {
    group = {
      includes: (item) => item.metadata?.license === "personal",
      getConflict: async () =>
        (await hasPersonalLicense(database, user.id)) ? "owned" : null,
    };
  } else if (credit) {
    const { purchaseId } = credit;
    group = {
      includes: (item) => item.metadata?.credit_purchase_id === purchaseId,
      // The license counted toward a team of another page, it ended, or staff
      // moved it. The next try starts with the price of that moment.
      getConflict: async () => {
        const params = { userId: user.id, purchaseId };
        return (await hasActivePurchase(database, params)) ? null : "replaced";
      },
    };
  }
  if (group) {
    let conflict: CheckoutConflict | "stripe" | null;
    try {
      conflict = await getCheckoutConflict({
        database,
        stripe,
        customerId,
        group,
        sessionId: session.id,
      });
    } catch (error) {
      console.error("Stripe could not list the sessions of a checkout", error);
      conflict = "stripe";
    }
    if (conflict) {
      // Each checkout expires only its own session here, because another one
      // can still show the newest.
      await expireSession(stripe, session.id);
      return { ok: false, error: conflict };
    }
  }

  const discount = session.total_details?.amount_discount ?? 0;
  const creditAmount = credit?.amount ?? 0;
  return {
    ok: true,
    clientSecret: session.client_secret,
    offer: {
      license,
      currency: found.currency,
      amount: found.amount,
      credit: creditAmount,
      total:
        (session.amount_subtotal ?? found.amount - creditAmount) - discount,
      promotion:
        applied && promotion ? { percentOff: promotion.percentOff } : null,
    },
  };
}

/** What the account page shows about Ariakit Plus. */
export interface PlusAccount {
  /** An active personal license. */
  personal: boolean;
  /** The active teams of the person, with a seat or as the owner. */
  teams: { id: string; name: string; owner: boolean; seat: boolean }[];
  /** The team invitations that wait for an answer of the person. */
  invitations: UserInvitation[];
  /** A Stripe customer with invoices. */
  billing: boolean;
}

export async function getPlusAccount(
  database: AnyDatabase,
  person: TeamUser,
): Promise<PlusAccount> {
  const userId = person.id;
  const [personal, teams, invitations, customerId] = await Promise.all([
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
    getUserInvitations(database, person),
    getBillingCustomerId(database, userId),
  ]);
  return { personal, teams, invitations, billing: !!customerId };
}
