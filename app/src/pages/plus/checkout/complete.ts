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
import { getRetryPath } from "#app/lib/checkout.ts";
import { fulfillAndSettle } from "#app/lib/fulfillment.ts";
import { logError } from "#app/lib/log-error.ts";
import { ACCOUNT_PATH, CHECKOUT_PATH } from "#app/lib/paths.ts";
import { getDatabase } from "#app/lib/plus.server.ts";
import { getStripeClient } from "#app/lib/stripe.ts";

export const prerender = false;

/**
 * Stripe's form sends the buyer here after the payment. This gives the license
 * at once, so the account shows it without waiting for the webhook, and then
 * leaves this address, so a reload does not ask Stripe again.
 */
export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const go = (path: string, status?: string) => {
    const location = new URL(path, url.origin);
    if (status) {
      location.searchParams.set("checkout", status);
    }
    return Response.redirect(location.href, 303);
  };
  const sessionId = url.searchParams.get("session_id");
  const stripe = getStripeClient();
  if (!stripe || !sessionId?.startsWith("cs_")) {
    return go(CHECKOUT_PATH, "error");
  }
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const database = getDatabase();
    const result = await fulfillAndSettle({ database, stripe, session });
    if (result.status === "fulfilled") return go(ACCOUNT_PATH, "complete");
    // A refund or a dispute ended it, and the account shows what remains.
    if (result.status === "ended") return go(ACCOUNT_PATH);
    if (result.status === "processing") return go(ACCOUNT_PATH, "processing");
    if (result.status === "open") return go(getRetryPath(session), "open");
    return go(CHECKOUT_PATH, "error");
  } catch (error) {
    // The webhook gives the license too, so the account can show it soon.
    logError("The return page could not fulfill a checkout:", error);
    return go(ACCOUNT_PATH, "pending");
  }
};
