/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type Stripe from "stripe";
import { getEndPurchaseQueries } from "../../app/src/lib/plus.ts";
import type { ChangeParams, ChangeResult } from "./change-log.ts";
import { UUID, cleanReason, saveEntry, wasSent } from "./change-log.ts";
import type { Database } from "./database.ts";
import { logError } from "./log-error.ts";
import { parseAmount } from "./money.ts";
import { canRefund, hasRefundablePayment } from "./rules.ts";
import { purchase, team, user } from "./schema.ts";

/** What the buyer paid with tax, and what Stripe already gave back. */
export interface Payment {
  amount: number;
  refunded: number;
  currency: string;
}

/** The charge of a payment intent, or `null` if it has none. */
export async function getPayment(
  stripe: Stripe,
  paymentIntentId: string,
): Promise<Payment | null> {
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId, {
    expand: ["latest_charge"],
  });
  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string") return null;
  return {
    amount: charge.amount,
    refunded: charge.amount_refunded,
    currency: charge.currency,
  };
}

// The team whose price this personal purchase counted toward.
const creditTeam = alias(team, "credit_team");

interface FindPurchaseParams {
  userId: string;
  purchaseId: string;
}

/**
 * A purchase of an account, with the email address of the account. For a team,
 * the personal purchase that counted toward its price, and for a personal
 * purchase, the team that it counted toward.
 */
function findPurchase(
  database: Database,
  { userId, purchaseId }: FindPurchaseParams,
) {
  return (
    database
      .select({
        purchase,
        email: user.email,
        teamId: team.id,
        creditPurchaseId: team.creditPurchaseId,
        creditTeam: { id: creditTeam.id, name: creditTeam.name },
      })
      .from(purchase)
      .innerJoin(user, eq(user.id, purchase.userId))
      .leftJoin(team, eq(team.purchaseId, purchase.id))
      // The active team that counts this license toward its price. When a team
      // ends, the license is active again and can count toward another one.
      .leftJoin(
        creditTeam,
        and(
          eq(creditTeam.creditPurchaseId, purchase.id),
          eq(purchase.status, "upgraded"),
          sql`exists (
            select 1 from "purchase" as "teamPurchase"
            where "teamPurchase"."id" = ${creditTeam.purchaseId}
            and "teamPurchase"."status" = 'active'
          )`,
        ),
      )
      .where(and(eq(purchase.id, purchaseId), eq(purchase.userId, userId)))
      // The team of the same account first, because a team of the person who had
      // the license before can have it too.
      .orderBy(
        desc(sql`(
          select "teamPurchase"."user_id" from "purchase" as "teamPurchase"
          where "teamPurchase"."id" = ${creditTeam.purchaseId}
        ) is ${purchase.userId}`),
      )
      .get()
  );
}

/** A purchase of an account that staff can refund, as `findPurchase` reads. */
export async function getRefundable(
  database: Database,
  params: FindPurchaseParams,
) {
  const found = await findPurchase(database, params);
  if (!found || !canRefund(found.purchase)) return null;
  return found;
}

export interface RefundPurchaseParams extends ChangeParams {
  userId: string;
  purchaseId: string;
  /** A value that the form brings, so a second send refunds once. */
  refundId: string;
  /** As staff wrote it, or empty for all that remains. */
  amount: string;
  /** The currency of the charge, which the page showed the amounts in. */
  currency: string;
}

export type RefundResult = ChangeResult & {
  full?: boolean;
  /** Stripe accepted the refund, but it has not sent the money yet. */
  pending?: boolean;
};

/** What a refund did, as its log entry and its message on the page name it. */
export function getRefundAction({ full, pending }: RefundResult) {
  if (pending) return full ? "full_refund_pending" : "refund_pending";
  return full ? "full_refund" : "refund";
}

/**
 * Refunds a payment in Stripe, then logs it. A refund that Stripe sent and that
 * leaves nothing more to refund ends the purchase, as a full refund does, in
 * the same batch as the log entry. A smaller or pending one keeps it.
 */
export async function refundPurchase(
  database: Database,
  stripe: Stripe | null,
  params: RefundPurchaseParams,
): Promise<RefundResult> {
  const { userId, purchaseId, refundId, staffEmail } = params;
  const reason = cleanReason(params.reason);
  if (!reason) return { ok: false, error: "reason" };
  if (!stripe) return { ok: false, error: "stripeKey" };
  if (!UUID.test(refundId)) return { ok: false, error: "form" };
  const found = await findPurchase(database, { userId, purchaseId });
  // A refund form sent again, such as after a network error, refunds nothing
  // more. This check comes after the read above, so a send that ended the
  // purchase before that read shows here too.
  if (await wasSent(database, refundId)) return { ok: false, error: "sent" };
  if (!found) return { ok: false, error: "refund" };
  const refundable = canRefund(found.purchase);
  // The webhook ends a purchase when Stripe refunds all of it, also when the
  // log entry of the refund failed to save. The same form sent again then only
  // finds and logs its refund below.
  const ended =
    found.purchase.status === "refunded" &&
    hasRefundablePayment(found.purchase);
  if (!refundable && !ended) return { ok: false, error: "refund" };
  const paymentIntent = found.purchase.stripePaymentId;
  if (!paymentIntent) return { ok: false, error: "refund" };
  let amount: number | undefined;
  if (params.amount.trim()) {
    // Stripe refunds in the currency of the charge, and refuses another one.
    if (!/^[a-z]{3}$/.test(params.currency)) {
      return { ok: false, error: "form" };
    }
    const parsed = parseAmount(params.amount, params.currency);
    if (!parsed) return { ok: false, error: "amount" };
    amount = parsed;
  }

  let refund: Stripe.Refund;
  let sentBefore: Stripe.Refund | undefined;
  try {
    // Stripe forgets an idempotency key after a day. A form sent again after
    // its refund was not logged finds that refund by its log id, and does not
    // refund twice.
    const earlier = stripe.refunds.list({
      payment_intent: paymentIntent,
      limit: 100,
      expand: ["data.charge"],
    });
    for await (const item of earlier) {
      if (item.metadata?.log_id !== refundId) continue;
      sentBefore = item;
      break;
    }
    if (ended && !sentBefore) return { ok: false, error: "refund" };
    refund =
      sentBefore ??
      (await stripe.refunds.create(
        {
          payment_intent: paymentIntent,
          // Without an amount, Stripe refunds all that remains.
          ...(amount && { amount }),
          // The id of the log entry, so a form sent again finds this refund in
          // the list above.
          metadata: { purchase_id: purchaseId, log_id: refundId },
          // The charge after this refund, to tell whether any money remains.
          expand: ["charge"],
        },
        { idempotencyKey: refundId },
      ));
  } catch (error) {
    logError("Stripe refused a refund:", error);
    return { ok: false, error: "stripe" };
  }

  // Stripe can create a refund that has already failed, or one that it sends
  // later, such as when the balance cannot cover it yet. A pending refund ends
  // no purchase, so the buyer keeps Plus until Stripe sends the money, and a
  // refund that fails then leaves nothing to undo. The webhook is to end it
  // when Stripe sends the money.
  // https://github.com/ariakit/ariakit/issues/8982
  if (refund.status === "failed" || refund.status === "canceled") {
    console.error("Stripe did not refund", refund.id, refund.failure_reason);
    return { ok: false, error: "stripe" };
  }
  const pending = refund.status !== "succeeded";
  const charge = refund.charge;
  const full = typeof charge === "object" && !!charge?.refunded;
  try {
    await saveEntry(
      database,
      full && !pending
        ? getEndPurchaseQueries(database, { purchaseId, status: "refunded" })
        : [],
      {
        // With the id of the form, so the same form sent again logs once and
        // then refunds nothing more.
        id: refundId,
        action: getRefundAction({ ok: true, full, pending }),
        staffEmail,
        reason,
        userId,
        purchaseId,
        // So the history of the team shows a refund of its purchase.
        teamId: found.teamId,
        amount: refund.amount,
        currency: refund.currency,
      },
    );
  } catch (error) {
    // Stripe already refunded, so the page must not suggest a second refund.
    logError(`Saving refund ${refund.id}:`, error);
    return { ok: false, error: "refundSaved" };
  }
  // The log now has the refund that this form made before, with its own amount
  // from Stripe. The page says that the form was sent before, so staff do not
  // read the values of this send as a new refund.
  if (sentBefore) return { ok: false, error: "sent" };
  return { ok: true, full, pending };
}

export type Refundable = NonNullable<Awaited<ReturnType<typeof getRefundable>>>;
