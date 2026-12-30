/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Stripe } from "stripe";
import { fulfillAndSettle } from "./fulfillment.ts";
import { getMembershipId } from "./plus-account.ts";
import { getDatabase } from "./plus.server.ts";

export type CompleteCheckoutResult =
  /** The buyer has the license now, with this id in the account. */
  | { status: "paid" | "processing"; membershipId: string }
  /** The buyer did not pay. */
  | { status: "open" }
  /** A refund or a dispute ended the license. */
  | { status: "ended" }
  /** The session is not one of the checkout of the site. */
  | { status: "ignored" };

/**
 * Gives the license of a payment at once, so that the buyer does not wait for
 * the webhook. The webhook does the same later, and changes nothing then.
 */
export async function completeCheckout(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
): Promise<CompleteCheckoutResult> {
  const database = getDatabase();
  const result = await fulfillAndSettle({ database, stripe, session });
  if (result.status === "fulfilled") {
    const membershipId = await getMembershipId(database, result.purchaseId);
    return { status: "paid", membershipId };
  }
  if (result.status === "processing") {
    // The account has a payment that waits by the id of its session.
    return { status: "processing", membershipId: session.id };
  }
  return { status: result.status };
}
