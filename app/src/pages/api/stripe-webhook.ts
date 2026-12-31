/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import type { Stripe } from "stripe";
import { sendEmail } from "#app/lib/email.ts";
import {
  endDisputedPurchase,
  fulfillAndSettle,
  refusePendingCheckout,
  settleRefunds,
} from "#app/lib/fulfillment.ts";
import { logError } from "#app/lib/log-error.ts";
import { createLogger } from "#app/lib/logger.ts";
import { objectId } from "#app/lib/object.ts";
import { getDatabase } from "#app/lib/plus.server.ts";
import { getRefusalMessage } from "#app/lib/refused-payment.ts";
import { badRequest, internalServerError, ok } from "#app/lib/response.ts";
import { getStripeClient } from "#app/lib/stripe.ts";

export const prerender = false;

const logger = createLogger("stripe-webhook");

/**
 * Applies one event of the Stripe account of Ariakit FZ-LLC. Each step can run
 * again with the same result, because Stripe can send an event more than once,
 * and in any order. An error answers 500, and Stripe sends the event again for
 * up to three days.
 *
 * Stripe sends only the events that the settings of the webhook list, so a new
 * case here needs its event there too, in the test mode and in the live one.
 */
async function applyEvent(stripe: Stripe, event: Stripe.Event, origin: string) {
  const database = getDatabase();
  const settle = async (paymentIntentId: string, chargeId: string) => {
    const result = await settleRefunds({
      database,
      stripe,
      paymentIntentId,
      chargeId,
    });
    if (!result) return;
    // `settleRefunds` warns staff about a purchase that is active again.
    logger.info(event.type, event.id, result.change, result.purchaseId);
  };
  switch (event.type) {
    // A payment that takes days, such as a bank transfer, completes the session
    // first and pays later.
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const result = await fulfillAndSettle({
        database,
        stripe,
        session: event.data.object,
      });
      logger.info(event.type, event.id, result.status);
      return;
    }
    // A payment that waited failed, such as when the bank refused it.
    case "checkout.session.async_payment_failed": {
      await refusePendingCheckout({
        database,
        session: event.data.object,
        sendRefusal: (payment) => sendEmail(getRefusalMessage(payment, origin)),
      });
      return;
    }
    // A new refund, from the dashboard or from Stripe's own dashboard, also
    // one that waits or is partial.
    case "charge.refunded": {
      const charge = event.data.object;
      const paymentIntentId = objectId(charge.payment_intent);
      if (!paymentIntentId) return;
      await settle(paymentIntentId, charge.id);
      return;
    }
    // A refund that waited succeeds, or a refund fails, also after it
    // succeeded.
    case "refund.updated":
    case "refund.failed": {
      const refund = event.data.object;
      const paymentIntentId = objectId(refund.payment_intent);
      const chargeId = objectId(refund.charge);
      if (!paymentIntentId || !chargeId) return;
      await settle(paymentIntentId, chargeId);
      return;
    }
    case "charge.dispute.closed": {
      const dispute = event.data.object;
      const paymentIntentId = objectId(dispute.payment_intent);
      if (dispute.status !== "lost" || !paymentIntentId) return;
      await endDisputedPurchase(database, paymentIntentId);
      return;
    }
  }
}

export const POST: APIRoute = async ({ request }) => {
  const stripe = getStripeClient();
  if (!stripe) {
    logger.error("Stripe not configured");
    return internalServerError();
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    logger.error("No signature");
    return badRequest();
  }
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    logger.error("Stripe webhook secret not configured");
    return internalServerError();
  }

  const body = await request.text();
  let event: Stripe.Event;
  try {
    // Stripe's Worker build checks signatures only asynchronously, so
    // `constructEvent` always throws here.
    event = await stripe.webhooks.constructEventAsync(body, signature, secret);
  } catch (error) {
    logError("Could not read the Stripe event:", error);
    return badRequest();
  }

  try {
    await applyEvent(stripe, event, new URL(request.url).origin);
  } catch (error) {
    logError(`The Stripe event ${event.id} (${event.type}) failed:`, error);
    return internalServerError();
  }
  return ok();
};
