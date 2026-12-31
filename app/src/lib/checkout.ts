/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, desc, eq, not, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
// oxlint-disable-next-line no-named-as-default
import Stripe from "stripe";
import { customer, pendingCheckout, purchase } from "./db-schema.ts";
import type {
  CheckoutMetadata,
  Credit,
  Database,
  SendRefusal,
} from "./fulfillment.ts";
import {
  deletePendingCheckout,
  fulfillAndSettle,
  getAmountLeft,
  getPaymentId,
  refusePendingCheckout,
} from "./fulfillment.ts";
import type { License } from "./license.ts";
import { isLicense, licenses } from "./license.ts";
import { logError, logWarning } from "./log-error.ts";
import type { Offer } from "./offer.ts";
import {
  applyPercentOff,
  getOffer,
  getOfferPromotion,
  getPrice,
  getPromotion,
} from "./offer.ts";
import { CHECKOUT_RETURN_PATH } from "./paths.ts";
import { getPlaceHref } from "./plus-place.ts";
import { countsTowardActiveTeam } from "./plus.ts";

type AnyDatabase = BaseSQLiteDatabase<"async", unknown>;

export async function hasPersonalLicense(
  database: AnyDatabase,
  userId: string,
) {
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

// A license that staff moved away and back can be active although a team counts
// it.
const canCountTowardTeam = and(
  eq(purchase.status, "active"),
  not(countsTowardActiveTeam),
);

interface GetCreditPurchasesParams {
  userId: string;
  currency: string;
}

/** The licenses of a buyer that can count toward a team, best one first. */
function getCreditPurchases(
  database: AnyDatabase,
  { userId, currency }: GetCreditPurchasesParams,
) {
  return database
    .select({
      id: purchase.id,
      amount: purchase.amount,
      stripePaymentId: purchase.stripePaymentId,
    })
    .from(purchase)
    .where(
      and(
        eq(purchase.userId, userId),
        eq(purchase.license, "personal"),
        canCountTowardTeam,
        eq(purchase.stripeAccount, "fz-llc"),
        eq(purchase.currency, currency),
      ),
    )
    .orderBy(desc(purchase.amount));
}

interface GetCreditParams {
  database: AnyDatabase;
  stripe: Stripe;
  userId: string;
  /** The price of the team. */
  price: { amount: number; currency: string };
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
  const { currency } = price;
  const purchases = await getCreditPurchases(database, { userId, currency });
  let credit: Credit | null = null;
  for (const { id, ...payment } of purchases) {
    const left = await getAmountLeft(stripe, payment);
    if (left <= (credit?.amount ?? 0)) continue;
    credit = { purchaseId: id, amount: left };
  }
  return credit && { ...credit, amount: Math.min(credit.amount, price.amount) };
}

interface IsCreditFreeParams {
  userId: string;
  purchaseId: string;
}

/** Whether a license of a buyer can still count toward a team. */
async function isCreditFree(
  database: AnyDatabase,
  { userId, purchaseId }: IsCreditFreeParams,
) {
  const row = await database
    .select({ id: purchase.id })
    .from(purchase)
    .where(
      and(
        eq(purchase.id, purchaseId),
        eq(purchase.userId, userId),
        canCountTowardTeam,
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

// The bank refused the payment, the buyer did not send the money in time, or
// staff canceled it.
const refusedStatuses = new Set<Stripe.PaymentIntent.Status>([
  "requires_payment_method",
  "canceled",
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
    logWarning(`Stripe did not expire the session ${sessionId}:`, error);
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
  const { license, code } = session.metadata ?? {};
  return getPlaceHref(
    isLicense(license)
      ? { view: "checkout", license, step: "payment" }
      : { view: "checkout", license: null, step: "license" },
    { code },
  );
}

export interface GetPageOffersParams {
  /** The buyer who is signed in. */
  userId: string | null;
  country: string | null;
  /** The code of a promotion, from the link that the buyer opened. */
  code: string | null;
}

/**
 * What each license costs a person, for the page before the payment. A license
 * without a price is not there. The credit is what the buyer paid, because only
 * Stripe knows about a partial refund, and an answer of Stripe would make each
 * page wait. The checkout asks Stripe, and its offer takes the place of this
 * one.
 */
export async function getPageOffers(
  database: AnyDatabase,
  { userId, country, code }: GetPageOffersParams,
): Promise<Offer[]> {
  const offers = await Promise.all(
    licenses.map((license) =>
      getOffer(database, { license, country, code, userId }),
    ),
  );
  const found = offers.filter((offer) => offer !== null);
  const team = found.find(({ license }) => license === "team");
  // The rest is as in `startCheckout`.
  if (!userId || !team || !team.total) return found;
  const { currency, amount, promotion } = team;
  const [best] = await getCreditPurchases(database, { userId, currency });
  const credit = Math.min(best?.amount ?? 0, amount);
  if (!credit) return found;
  const rest = amount - credit;
  const withCredit: Offer = {
    ...team,
    credit,
    total: promotion ? applyPercentOff(rest, promotion.percentOff) : rest,
    promotion: rest ? promotion : null,
  };
  return found.map((offer) => (offer === team ? withCredit : offer));
}

/** How long a page waits for Stripe, for all of its answers together. */
const SETTLE_TIMEOUT = 5000;

export interface SettlePendingCheckoutsParams {
  database: Database;
  stripe: Stripe;
  userId: string;
  sendRefusal: SendRefusal;
  /** Keeps the rest of the work going after the response. */
  waitUntil: (promise: Promise<unknown>) => void;
}

/**
 * Asks Stripe about the payments of a person that waited for a bank. One that
 * the bank confirmed gives its license here too, and one that failed sends its
 * email, so the account does not wait for the webhook. Most people have none,
 * and then this asks nobody.
 *
 * Each page of the person waits for this, but only for a moment. The account
 * then still shows that the payment waits.
 */
export async function settlePendingCheckouts({
  database,
  stripe,
  userId,
  sendRefusal,
  waitUntil,
}: SettlePendingCheckoutsParams) {
  const rows = await database
    .select({ sessionId: pendingCheckout.sessionId })
    .from(pendingCheckout)
    .where(eq(pendingCheckout.userId, userId));
  if (!rows.length) return;
  const settle = async (sessionId: string) => {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["payment_intent"],
      });
      if (session.payment_status !== "unpaid") {
        await fulfillAndSettle({ database, stripe, session });
        return;
      }
      const { payment_intent: payment } = session;
      if (typeof payment !== "object" || !payment) return;
      if (!refusedStatuses.has(payment.status)) return;
      try {
        await refusePendingCheckout({ database, session, sendRefusal });
      } finally {
        // An address can refuse every email, and the account must not say that
        // this payment is on its way. So the email has no other try after this
        // one, also not from the webhook.
        await deletePendingCheckout(database, sessionId);
      }
    } catch (error) {
      // Without an answer of Stripe, the account still shows that the payment
      // waits, and the next visit asks again.
      logError(`The payment of ${sessionId} could not be settled:`, error);
    }
  };
  const settled = Promise.all(rows.map(({ sessionId }) => settle(sessionId)));
  waitUntil(settled);
  const { promise: timeout, resolve } = Promise.withResolvers<void>();
  const timer = setTimeout(resolve, SETTLE_TIMEOUT);
  await Promise.race([settled, timeout]);
  clearTimeout(timer);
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
  | { ok: true; sessionId: string; clientSecret: string; offer: Offer }
  | {
      ok: false;
      error: CheckoutConflict | "unavailable" | "stripe";
    };

/**
 * Starts a Checkout Session for a license, with its price for the country of
 * the buyer and the best promotion that the buyer can use. A personal license
 * of the buyer first lowers the price of a team, as `getCredit` describes. When
 * one of the two makes the team free, the buyer keeps the other. Stripe adds
 * the tax, and the buyer pays in the form of `ui_mode: "form"` on our page.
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
  const findCredit = async () => {
    if (personal) return null;
    return getCredit({ database, stripe, userId: user.id, price: found });
  };
  // When the promotion or the credit makes the team free, the other has nothing
  // to take off, so it must not end or count as used.
  const free = promotion?.percentOff === 100;
  let customerId: string;
  let credit: Credit | null;
  try {
    [customerId, credit] = await Promise.all([
      getOrCreateCustomerId({ database, stripe, user }),
      free ? null : findCredit(),
    ]);
  } catch (error) {
    // Without an answer about the credit, the buyer must not pay the price.
    logError("Stripe refused the customer or the credit:", error);
    return { ok: false, error: "stripe" };
  }

  let applied = credit?.amount === found.amount ? null : promotion;

  const create = () => {
    const metadata: CheckoutMetadata = {
      user_id: user.id,
      license,
      ...(applied && { promotion_id: applied.id }),
      ...(credit && {
        credit_purchase_id: credit.purchaseId,
        credit_amount: String(credit.amount),
      }),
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
      payment_intent_data: {
        metadata: { ...metadata },
        // Stripe then sends a receipt for each payment, also for one that waits
        // for a bank, which the page promises.
        receipt_email: user.email,
      },
      // Stripe writes the id of the session in place of the braces, so this is
      // not a URL object, which would encode them.
      return_url: `${origin}${CHECKOUT_RETURN_PATH}?session_id={CHECKOUT_SESSION_ID}`,
    });
  };

  let session: Stripe.Checkout.Session;
  try {
    try {
      session = await create();
    } catch (error) {
      // Stripe refuses a promotion that ended or reached its limit there, such
      // as one that staff turned off in Stripe's dashboard. That error names no
      // parameter (`promotion_code_inactive`), so any refusal tries once more
      // without the promotion. The buyer then pays the price, and the page
      // shows the amount of this session.
      const refused = error instanceof Stripe.errors.StripeInvalidRequestError;
      if (!applied || !refused) throw error;
      // Staff can then end the promotion in the dashboard too.
      logWarning(`Stripe refused the promotion ${applied.id}:`, error);
      applied = null;
      if (free) {
        credit = await findCredit();
      }
      session = await create();
    }
  } catch (error) {
    logError("Stripe refused a Checkout Session:", error);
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
        return (await isCreditFree(database, params)) ? null : "replaced";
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
      logError("Stripe could not list the sessions of a checkout:", error);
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
    sessionId: session.id,
    clientSecret: session.client_secret,
    offer: {
      license,
      currency: found.currency,
      amount: found.amount,
      credit: creditAmount,
      total:
        (session.amount_subtotal ?? found.amount - creditAmount) - discount,
      promotion: applied && getOfferPromotion(applied),
    },
  };
}
