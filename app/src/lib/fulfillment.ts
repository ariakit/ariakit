/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import type { BatchItem, BatchResponse } from "drizzle-orm/batch";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Stripe } from "stripe";
import { user } from "./auth-schema.ts";
import {
  pendingCheckout,
  promotion,
  purchase,
  seat,
  team,
} from "./db-schema.ts";
import type { License } from "./license.ts";
import { isLicense } from "./license.ts";
import { objectId } from "./object.ts";
import {
  countsTowardActiveTeam,
  getEndPurchaseQueries,
  getRestorePurchaseQueries,
} from "./plus.ts";

/** A Drizzle database that runs a batch as one transaction, as D1 does. */
export interface Database extends BaseSQLiteDatabase<"async", unknown> {
  batch<U extends BatchItem<"sqlite">, T extends Readonly<[U, ...U[]]>>(
    batch: T,
  ): Promise<BatchResponse<T>>;
}

type Statements = [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]];

/**
 * The metadata of a Checkout Session of the site. A session without it comes
 * from somewhere else, such as a payment link, and gives no license.
 */
export interface CheckoutMetadata {
  user_id: string;
  license: License;
  /** The promotion in D1 that the session applied. */
  promotion_id?: string;
  /** The personal purchase in D1 that lowered the price of the team. */
  credit_purchase_id?: string;
  /** What it took off the price, as `Credit` describes. */
  credit_amount?: string;
  /** The code in the link of the buyer, who keeps it to try again. */
  code?: string;
}

/** What a personal license takes off the price of a team. */
export interface Credit {
  /** The personal purchase that counts toward the team. */
  purchaseId: string;
  /** Without tax, in the smallest unit of the currency of the price. */
  amount: number;
}

function readCredit(metadata: Stripe.Metadata): Credit | null {
  const purchaseId = metadata.credit_purchase_id;
  if (!purchaseId) return null;
  return { purchaseId, amount: Number(metadata.credit_amount) };
}

function readMetadata(metadata: Stripe.Metadata | null) {
  const userId = metadata?.user_id;
  const license = metadata?.license;
  if (!userId) return null;
  if (!isLicense(license)) return null;
  return {
    userId,
    license,
    promotionId: metadata.promotion_id || null,
    credit: readCredit(metadata),
  };
}

/**
 * Returns what the buyer paid for the license, without tax, in the currency of
 * the price. When Stripe shows the price in the local currency of the buyer,
 * the session keeps the amounts in the currency of the price, and only
 * `presentment_details` has the local amount. An upgrade credit must be in the
 * currency of the price. For a team with a credit, this is the difference.
 */
export function getPaidAmount(session: Stripe.Checkout.Session) {
  const discount = session.total_details?.amount_discount ?? 0;
  const subtotal = session.amount_subtotal ?? 0;
  return { amount: subtotal - discount, currency: session.currency };
}

export interface GetAmountLeftParams {
  /** What the buyer paid, without tax. A grant has none. */
  amount: number | null;
  stripePaymentId: string | null;
}

/** Whether the seller lost a dispute of a charge. It is not a refund. */
async function hasLostDispute(stripe: Stripe, charge: Stripe.Charge) {
  if (!charge.disputed) return false;
  for await (const dispute of stripe.disputes.list({
    charge: charge.id,
    limit: 100,
  })) {
    if (dispute.status === "lost") return true;
  }
  return false;
}

/**
 * How much of the amount of a purchase is left after refunds and lost disputes.
 * The charge has the tax and the amount does not, so a refund takes the same
 * share of both.
 */
export async function getAmountLeft(
  stripe: Stripe,
  { amount, stripePaymentId }: GetAmountLeftParams,
) {
  if (!amount || !stripePaymentId) return 0;
  const paymentIntent = await stripe.paymentIntents.retrieve(stripePaymentId, {
    expand: ["latest_charge"],
  });
  const charge = paymentIntent.latest_charge;
  if (!charge || typeof charge === "string") return 0;
  if (await hasLostDispute(stripe, charge)) return 0;
  const left = charge.amount - charge.amount_refunded;
  return Math.floor((amount * left) / charge.amount);
}

/**
 * The payment id of a purchase, as the comment of `stripePaymentId` describes:
 * the payment intent, or the checkout session when nothing was charged.
 */
export function getPaymentId(session: Stripe.Checkout.Session) {
  return objectId(session.payment_intent) ?? session.id;
}

export type FulfillResult =
  | { status: "fulfilled"; purchaseId: string; license: License }
  /** A full refund or a lost dispute ended the purchase of the session. */
  | { status: "ended"; purchaseId: string }
  /** Stripe waits for a payment method that takes days, such as a transfer. */
  | { status: "processing" }
  /** The buyer has not paid, or left. */
  | { status: "open" }
  /** The session is not one of the checkout of the site. */
  | { status: "ignored" };

/**
 * The first name of a new team, which its owner can change. A second team of
 * the same owner gets a number, so that the two do not look the same. It is a
 * part of the insert, because two payments can end at the same time.
 */
function getTeamName(ownerId: string, email: string) {
  const base = `${email.split("@")[0] || "Ariakit Plus"}'s team`;
  // Goes on to the next number as long as the owner has a team with the name.
  return sql`(
    with recursive "names" ("number", "name") as (
      select 1, ${base}
      union all
      select "number" + 1, ${base} || ' ' || ("number" + 1) from "names"
      where exists (
        select 1 from ${team}
        where ${team.ownerId} = ${ownerId} and ${team.name} = "names"."name"
      )
    )
    select "name" from "names" order by "number" desc limit 1
  )`;
}

/** Keeps a payment that waits for a bank, so that the account shows it. */
async function savePendingCheckout(
  database: Database,
  session: Stripe.Checkout.Session,
) {
  const metadata = readMetadata(session.metadata);
  if (!metadata) return;
  const { userId, license } = metadata;
  // The buyer can delete the account before the payment ends. An event from
  // before the payment can also come after the license.
  await database
    .insert(pendingCheckout)
    .select(
      sql`select ${session.id}, ${user.id}, ${license}, 'waiting', ${Date.now()}
          from ${user} where ${user.id} = ${userId}
          and not exists (
            select 1 from ${purchase}
            where ${purchase.stripeAccount} = 'fz-llc'
            and ${purchase.stripePaymentId} = ${getPaymentId(session)}
          )`,
    )
    .onConflictDoNothing();
}

/**
 * Hides a payment that does not wait anymore from the account. The webhook then
 * gives the license, or tells the buyer that the payment failed.
 */
export async function hidePendingCheckout(
  database: BaseSQLiteDatabase<"async", unknown>,
  sessionId: string,
) {
  await database
    .update(pendingCheckout)
    .set({ status: "refused" })
    .where(
      and(
        eq(pendingCheckout.sessionId, sessionId),
        // The webhook can be faster, and must not send its email again.
        eq(pendingCheckout.status, "waiting"),
      ),
    );
}

export interface RefusedPayment {
  /** The address of the buyer. */
  email: string;
  license: License;
  session: Stripe.Checkout.Session;
}

export interface RefusePendingCheckoutParams {
  database: Database;
  session: Stripe.Checkout.Session;
  /** Sends the email about the payment. */
  sendRefusal: (payment: RefusedPayment) => Promise<void>;
}

/**
 * Tells the buyer once that a payment that waited failed. The email goes first,
 * so that Stripe sends the event again after an error.
 */
export async function refusePendingCheckout({
  database,
  session,
  sendRefusal,
}: RefusePendingCheckoutParams) {
  // This event can come before the one that saves the payment.
  await savePendingCheckout(database, session);
  const refused = await database
    .select({ email: user.email, license: pendingCheckout.license })
    .from(pendingCheckout)
    .innerJoin(user, eq(user.id, pendingCheckout.userId))
    .where(
      and(
        eq(pendingCheckout.sessionId, session.id),
        ne(pendingCheckout.status, "notified"),
      ),
    )
    .get();
  if (!refused) return;
  await sendRefusal({ ...refused, session });
  await database
    .update(pendingCheckout)
    .set({ status: "notified" })
    .where(eq(pendingCheckout.sessionId, session.id));
}

/**
 * Gives the license of a paid Checkout Session to its buyer. The return page
 * and the webhook both call this, also at the same time, and a session gives
 * one purchase only: one batch writes the purchase with its team, the first
 * seat, the end of the personal license that counted toward the team, and the
 * use of the promotion, and the unique payment id of the purchase stops a
 * second one.
 */
export async function fulfillCheckout(
  database: Database,
  session: Stripe.Checkout.Session,
): Promise<FulfillResult> {
  const metadata = readMetadata(session.metadata);
  if (!metadata) return { status: "ignored" };
  if (session.status !== "complete") return { status: "open" };
  // A free checkout is `paid` too. `no_payment_required` would be one also.
  if (session.payment_status === "unpaid") return { status: "processing" };

  const { userId, license, promotionId, credit } = metadata;
  const paymentId = getPaymentId(session);
  const findPurchase = () =>
    database
      .select({ id: purchase.id })
      .from(purchase)
      .where(
        and(
          eq(purchase.stripeAccount, "fz-llc"),
          eq(purchase.stripePaymentId, paymentId),
        ),
      )
      .get();

  const found = await findPurchase();
  if (found) return { status: "fulfilled", purchaseId: found.id, license };

  const purchaseId = crypto.randomUUID();
  const { amount, currency } = getPaidAmount(session);
  // A buyer can delete the account before the payment ends. The purchase then
  // waits for staff, as one from the live site does.
  const existingUserId = sql`(select ${user.id} from ${user} where ${user.id} = ${userId})`;
  // Each statement after the insert runs only if the insert made this row, so a
  // second call for the same payment changes nothing.
  const inserted = sql`select 1 from ${purchase} where ${purchase.id} = ${purchaseId}`;

  const statements: Statements = [
    database
      .insert(purchase)
      .values({
        id: purchaseId,
        userId: existingUserId,
        stripeAccount: "fz-llc",
        stripePaymentId: paymentId,
        stripeCustomerId: objectId(session.customer),
        license,
        amount,
        currency,
      })
      .onConflictDoNothing(),
  ];

  if (license === "team") {
    const teamId = crypto.randomUUID();
    const email = session.customer_details?.email ?? "";
    const name = getTeamName(userId, email);
    const now = Date.now();
    const creditPurchaseId = credit?.purchaseId ?? null;
    // Empty when the license left the account of the buyer, who paid for the
    // team, or when it already counts toward another active team.
    const ownCreditId = sql`(
      select ${purchase.id} from ${purchase}
      where ${purchase.id} = ${creditPurchaseId}
      and ${purchase.userId} = ${userId}
      and not ${countsTowardActiveTeam}
    )`;
    statements.push(
      // The buyer owns the team and takes its first seat.
      database.insert(team).select(
        sql`select ${teamId}, ${name}, ${existingUserId},
            ${purchaseId}, ${ownCreditId}, ${now} where exists (${inserted})`,
      ),
      database.insert(seat).select(
        sql`select ${crypto.randomUUID()}, ${teamId}, ${user.id}, ${now}
            from ${user} where ${user.id} = ${userId}
            and exists (select 1 from ${team} where ${team.id} = ${teamId})`,
      ),
      // The seat replaces the personal license that counted toward the team.
      database
        .update(purchase)
        .set({ status: "upgraded" })
        .where(
          and(
            eq(purchase.status, "active"),
            sql`${purchase.id} = (
              select ${team.creditPurchaseId} from ${team}
              where ${team.id} = ${teamId}
            )`,
          ),
        ),
    );
  }

  if (promotionId) {
    statements.push(
      database
        .update(promotion)
        .set({ redemptions: sql`${promotion.redemptions} + 1` })
        .where(and(eq(promotion.id, promotionId), sql`exists (${inserted})`)),
    );
  }

  await database.batch(statements);
  const saved = await findPurchase();
  if (!saved) throw new Error(`No purchase for the payment ${paymentId}`);
  return { status: "fulfilled", purchaseId: saved.id, license };
}

/** The purchase of a payment of the Stripe account of Ariakit FZ-LLC. */
function findPaymentPurchase(database: Database, paymentIntentId: string) {
  return database
    .select({ id: purchase.id, status: purchase.status })
    .from(purchase)
    .where(
      and(
        eq(purchase.stripeAccount, "fz-llc"),
        eq(purchase.stripePaymentId, paymentIntentId),
      ),
    )
    .get();
}

export type SettleResult =
  | { change: "ended"; purchaseId: string }
  | { change: "restored"; purchaseId: string };

export interface SettleRefundsParams {
  database: Database;
  stripe: Stripe;
  paymentIntentId: string;
  chargeId: string;
}

// The number of times that `settleRefunds` reads Stripe again after a change.
// Each read follows a change of another event, so a few are enough.
const MAX_SETTLE_PASSES = 3;

/**
 * Makes the status of a purchase follow the refunds of its payment, after any
 * refund event. A payment that is all refunded, with no refund that waits, ends
 * the purchase. A purchase that a full refund ended is active again when a
 * refund fails later, so that the payment is not all refunded anymore.
 *
 * This reads the current state from Stripe, and not the event, so an event that
 * comes twice or late still gives the state of the payment. Two events that run
 * at the same moment can see two states, so after each change this reads Stripe
 * again, and the event that writes last also checks the newest state.
 *
 * Returns the last change, so the webhook can log it. Each change that makes a
 * purchase active again warns staff right before it, as `warnRestored`
 * describes, also when a later pass ends the purchase again.
 */
export async function settleRefunds(
  params: SettleRefundsParams,
): Promise<SettleResult | null> {
  let last: SettleResult | null = null;
  for (let pass = 0; pass < MAX_SETTLE_PASSES; pass++) {
    const change = await settleRefundsOnce(params);
    if (!change) break;
    last = change;
  }
  return last;
}

/**
 * Tells staff about a purchase that a failed refund made active again, because
 * the buyer asked for money and did not get it, and can have bought another
 * license since. Its team can also have no owner, when the owner deleted the
 * account after the end, and staff then passes it on in the dashboard.
 *
 * This runs right before the restore, because D1 can save a write and still
 * answer with an error, and the retry of the event then finds the purchase
 * active and changes nothing. A warning can repeat, such as when the restore
 * fails and the event comes again, or stand after a later change, and staff
 * then find the purchase as Stripe has it.
 */
function warnRestored(purchaseId: string, ownerless: boolean) {
  console.warn(
    ownerless
      ? "A refund failed, so its purchase becomes active again, and its team has no owner. Check the refund, and pass the team on in the dashboard."
      : "A refund failed, so its purchase becomes active again. Check the refund in the dashboard.",
    purchaseId,
  );
}

async function settleRefundsOnce({
  database,
  stripe,
  paymentIntentId,
  chargeId,
}: SettleRefundsParams): Promise<SettleResult | null> {
  const found = await findPaymentPurchase(database, paymentIntentId);
  if (!found) return null;
  const charge = await stripe.charges.retrieve(chargeId);
  // Stripe can mark a charge as refunded while a refund still waits, and that
  // refund can still fail.
  let waiting = false;
  for await (const refund of stripe.refunds.list({
    charge: chargeId,
    limit: 100,
  })) {
    if (refund.status === "pending" || refund.status === "requires_action") {
      waiting = true;
      break;
    }
  }
  if (charge.refunded && !waiting) {
    if (found.status !== "active" && found.status !== "upgraded") return null;
    await database.batch(
      getEndPurchaseQueries(database, {
        purchaseId: found.id,
        status: "refunded",
      }),
    );
    return { change: "ended", purchaseId: found.id };
  }
  if (charge.refunded || found.status !== "refunded") return null;
  // Read before the restore, so a failed read restores nothing, and the retry
  // of the event restores and warns.
  const ownerless = await database
    .select({ id: team.id })
    .from(team)
    .where(and(eq(team.purchaseId, found.id), isNull(team.ownerId)))
    .get();
  warnRestored(found.id, !!ownerless);
  await database.batch(getRestorePurchaseQueries(database, found.id));
  return { change: "restored", purchaseId: found.id };
}

/** Ends the purchase of a payment whose dispute the seller lost. */
export async function endDisputedPurchase(
  database: Database,
  paymentIntentId: string,
) {
  const found = await findPaymentPurchase(database, paymentIntentId);
  if (!found) return;
  await database.batch(
    getEndPurchaseQueries(database, {
      purchaseId: found.id,
      status: "dispute_lost",
    }),
  );
}

export interface SettlePaymentParams {
  database: Database;
  stripe: Stripe;
  paymentIntentId: string;
}

/**
 * Makes a purchase follow the lost disputes and the refunds of its payment, as
 * `settleRefunds` does. Stripe can send a refund or a dispute before the event
 * that completes the checkout, and the webhook then has no purchase to end, so
 * each fulfillment calls this after it saves the purchase. A payment with no
 * money back skips the refunds, so a purchase whose only refund failed waits
 * for the refund event that makes it active again.
 */
export async function settlePayment({
  database,
  stripe,
  paymentIntentId,
}: SettlePaymentParams) {
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
    expand: ["latest_charge"],
  });
  const charge = paymentIntent.latest_charge;
  if (!charge || typeof charge === "string") return;
  if (await hasLostDispute(stripe, charge)) {
    await endDisputedPurchase(database, paymentIntentId);
    return;
  }
  if (!charge.amount_refunded) return;
  await settleRefunds({
    database,
    stripe,
    paymentIntentId,
    chargeId: charge.id,
  });
}

interface WarnLostCreditParams {
  database: Database;
  stripe: Stripe;
  /** The purchase of the team. */
  purchaseId: string;
  /** What the checkout took off the price of the team. */
  credit: Credit;
}

/**
 * Tells staff about a team that cost less for a personal license that was worth
 * less at the payment. After the checkout started, a refund, a lost dispute, or
 * another team ended the license, a partial refund took a part of it, or it
 * left the account of the buyer. The buyer paid, so the team stays.
 *
 * This runs again for each fulfillment of the payment, so a warning can repeat,
 * and an answer that gets lost does not lose the warning.
 */
async function warnLostCredit({
  database,
  stripe,
  purchaseId,
  credit,
}: WarnLostCreditParams) {
  const counted = await database
    .select({
      status: purchase.status,
      amount: purchase.amount,
      stripePaymentId: purchase.stripePaymentId,
    })
    .from(purchase)
    .innerJoin(team, eq(team.creditPurchaseId, purchase.id))
    .where(eq(team.purchaseId, purchaseId))
    .get();
  if (counted?.status === "upgraded") {
    const left = await getAmountLeft(stripe, counted);
    if (left >= credit.amount) return;
  }
  console.warn(
    "A personal license took more off the price of a team than what is left of it. Check both purchases in the dashboard.",
    purchaseId,
    credit.purchaseId,
  );
}

export interface FulfillAndSettleParams {
  database: Database;
  stripe: Stripe;
  session: Stripe.Checkout.Session;
}

/**
 * Gives the license of a paid Checkout Session, and then ends it if Stripe
 * already refunded the payment in full or the seller lost a dispute of it. The
 * return page and the webhook both use this. An error leaves the purchase
 * saved, and a retry of the webhook settles it again, and warns staff about a
 * lost credit again.
 */
export async function fulfillAndSettle({
  database,
  stripe,
  session,
}: FulfillAndSettleParams): Promise<FulfillResult> {
  const result = await fulfillCheckout(database, session);
  if (result.status === "processing") {
    await savePendingCheckout(database, session);
  }
  if (result.status !== "fulfilled") return result;
  await database
    .delete(pendingCheckout)
    .where(eq(pendingCheckout.sessionId, session.id));
  // A free checkout has no payment to refund or dispute.
  const paymentIntentId = objectId(session.payment_intent);
  if (paymentIntentId) {
    await settlePayment({ database, stripe, paymentIntentId });
  }
  const row = await database
    .select({ status: purchase.status })
    .from(purchase)
    .where(eq(purchase.id, result.purchaseId))
    .get();
  if (row?.status === "refunded" || row?.status === "dispute_lost") {
    return { status: "ended", purchaseId: result.purchaseId };
  }
  const credit = session.metadata && readCredit(session.metadata);
  if (credit) {
    const { purchaseId } = result;
    await warnLostCredit({ database, stripe, purchaseId, credit });
  }
  return result;
}
