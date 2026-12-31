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
import { getBillingCustomerId } from "#app/lib/checkout.ts";
import { setFlash } from "#app/lib/flash.ts";
import { logError } from "#app/lib/log-error.ts";
import { ACCOUNT_PATH, SIGN_IN_PATH } from "#app/lib/paths.ts";
import {
  getDatabase,
  getRequestUser,
  isSameOrigin,
} from "#app/lib/plus.server.ts";
import { getStripeClient } from "#app/lib/stripe.ts";

export const prerender = false;

function redirect(location: string, headers: Headers) {
  headers.set("location", location);
  return new Response(null, { status: 303, headers });
}

/**
 * Opens Stripe's billing page of the person who is signed in, which lists the
 * invoices of each purchase. A form on the account page sends this.
 */
export const POST: APIRoute = async ({ cookies, request }) => {
  const { origin, protocol } = new URL(request.url);
  const account = new URL(ACCOUNT_PATH, origin).href;
  const fail = (headers: Headers) => {
    setFlash(cookies, { problem: "billing" }, protocol === "https:");
    return redirect(account, headers);
  };
  if (!isSameOrigin(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  const { user, headers } = await getRequestUser(request);
  if (!user) return redirect(new URL(SIGN_IN_PATH, origin).href, headers);
  const stripe = getStripeClient();
  const customerId = await getBillingCustomerId(getDatabase(), user.id);
  if (!stripe || !customerId) {
    return fail(headers);
  }
  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: account,
    });
    return redirect(session.url, headers);
  } catch (error) {
    logError("Stripe refused a billing session:", error);
    return fail(headers);
  }
};
