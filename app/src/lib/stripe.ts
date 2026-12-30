/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { env } from "cloudflare:workers";
// oxlint-disable-next-line no-named-as-default
import Stripe from "stripe";
import { createLogger } from "./logger.ts";

const logger = createLogger("stripe");

function createHttpClient(enabled: boolean) {
  if (!enabled) return;
  return Stripe.createFetchHttpClient(
    async (...args: Parameters<typeof fetch>) => {
      const { info, error } = logger.start();
      const input = args[0];
      const url =
        typeof input === "string"
          ? new URL(input)
          : input instanceof URL
            ? input
            : new URL(input.url);
      const response = await fetch(...args);
      if (response.ok) {
        info(url.pathname);
      } else {
        error(url.pathname, response.status);
        error(response.status, await response.clone().text());
      }
      return response;
    },
  );
}

// Astro replaces `import.meta.env` values at build time, when the secrets are
// not available, so they come from the Worker at run time.
const key = env.STRIPE_SECRET_KEY;
const stripe = key
  ? new Stripe(key, {
      maxNetworkRetries: 2,
      httpClient: createHttpClient(import.meta.env.DEV),
    })
  : null;

/**
 * The Stripe client of the site, or `null` without a key.
 *
 * The live and the test key are restricted keys with the permissions below, by
 * their names in Stripe's dashboard. Stripe refuses a call that needs another
 * one, so add it to both keys and to this list before you deploy the call. Keep
 * the two keys equal, so that staging fails before production does.
 *
 * - Charges and Refunds: read
 * - Checkout Sessions: write
 * - Coupons: read
 * - Customer Portal: write
 * - Customers: write
 * - Payment Disputes: read
 * - Payment Intents: read
 */
export function getStripeClient() {
  return stripe;
}
