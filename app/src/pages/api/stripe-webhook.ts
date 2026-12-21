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
import {
  endDisputedPurchase,
  fulfillAndSettle,
  settleRefunds,
} from "#app/lib/fulfillment.ts";
import { createLogger } from "#app/lib/logger.ts";
import { objectId } from "#app/lib/object.ts";
import { getDatabase } from "#app/lib/plus.server.ts";
import { badRequest, internalServerError, ok } from "#app/lib/response.ts";
import { getStripeClient } from "#app/lib/stripe.ts";

export const prerender = false;

const logger = createLogger("stripe-webhook");

/**
 * Applies one event of the Stripe account of Ariakit FZ-LLC. Each step can run
 * again with the same result, because Stripe can send an event more than once,
 * and in any order. An error answers 500, and Stripe sends the event again for
 * up to three days.
 */
async function applyEvent(stripe: Stripe, event: Stripe.Event) {
  const database = getDatabase();
  const settle = async (paymentIntentId: string, chargeId: string) => {
    const result = await settleRefunds({
      database,
      stripe,
      paymentIntentId,
      chargeId,
    });
    if (!result) return;
    logger.info(event.type, event.id, result.change, result.purchaseId);
    if (result.change === "restored" && result.ownerless) {
      logger.warn(
        "A refund failed, and the team of its purchase has no owner. Pass it on in the dashboard.",
        result.purchaseId,
      );
    }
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
    logger.error("Webhook error:", error);
    return badRequest();
  }

  try {
    await applyEvent(stripe, event);
  } catch (error) {
    logger.error("Event failed", event.id, event.type, error);
    return internalServerError();
  }
  return ok();
};
