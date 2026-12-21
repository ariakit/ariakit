/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// The rules that both the server and the pages read. The pages hydrate in the
// browser, so this module imports nothing that only the server can run.
import type { Purchase } from "./data.ts";
import type { Promotion } from "./promotions.ts";

export const MAX_REASON_LENGTH = 500;

/**
 * Whether a purchase has a payment in the Stripe account of Ariakit FZ-LLC. The
 * dashboard has no key of the legacy account, and a purchase with no charge has
 * no payment intent.
 */
export function hasRefundablePayment(item: Purchase) {
  if (item.stripeAccount !== "fz-llc") return false;
  return !!item.stripePaymentId?.startsWith("pi_");
}

/** Whether staff can refund a purchase here: a payment that has not ended. */
export function canRefund(item: Purchase) {
  if (!hasRefundablePayment(item)) return false;
  return item.status === "active" || item.status === "upgraded";
}

/** Whether a promotion still applies, ended, or reached its limit. */
export function getPromotionState(item: Promotion, now = Date.now()) {
  if (item.expiresAt && item.expiresAt.getTime() <= now) return "ended";
  if (item.maxRedemptions != null && item.redemptions >= item.maxRedemptions) {
    return "used";
  }
  return "active";
}
