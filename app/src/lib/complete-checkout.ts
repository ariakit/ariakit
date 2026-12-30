/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { FulfillAndSettleParams } from "./fulfillment.ts";
import { fulfillAndSettle } from "./fulfillment.ts";
import { getMembershipId, getPlusAccount } from "./plus-account.ts";
import type { TeamUser } from "./teams.ts";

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
export async function completeCheckout({
  database,
  stripe,
  session,
}: FulfillAndSettleParams): Promise<CompleteCheckoutResult> {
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

export interface CompleteForBuyerParams extends FulfillAndSettleParams {
  /** The buyer of the session. */
  user: TeamUser;
}

/**
 * Completes a checkout for the page where the buyer paid, which then shows the
 * account with the license. Returns `null` when the account does not have it,
 * such as when the webhook changed the payment in the meantime.
 */
export async function completeForBuyer({
  user,
  ...params
}: CompleteForBuyerParams) {
  const result = await completeCheckout(params);
  if (!("membershipId" in result)) return null;
  const { membershipId } = result;
  // This does not ask Stripe again, whose answer could be another one by now.
  const account = await getPlusAccount(params.database, user);
  const found = account.memberships.some(({ id }) => id === membershipId);
  return found ? { ...result, account } : null;
}
