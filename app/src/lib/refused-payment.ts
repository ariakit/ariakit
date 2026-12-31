/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createRefusedPaymentEmail } from "#app/components/auth-emails.react.tsx";
import type { EmailMessage } from "./auth.ts";
import { getRetryPath } from "./checkout.ts";
import type { RefusedPayment } from "./fulfillment.ts";

/**
 * The email about a payment that failed, with a link to try again. Previews
 * have an origin of their own.
 */
export function getRefusalMessage(
  { email, license, session }: RefusedPayment,
  origin: string,
): EmailMessage {
  const url = new URL(getRetryPath(session), origin).href;
  return { to: email, ...createRefusedPaymentEmail({ license, url }) };
}
