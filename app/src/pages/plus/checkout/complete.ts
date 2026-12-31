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
import { completeCheckout } from "#app/lib/complete-checkout.ts";
import { setFlash } from "#app/lib/flash.ts";
import { logError } from "#app/lib/log-error.ts";
import { SIGN_IN_PATH } from "#app/lib/paths.ts";
import type { Flash } from "#app/lib/plus-page.ts";
import { getPlaceHref } from "#app/lib/plus-place.ts";
import { getDatabase } from "#app/lib/plus.server.ts";
import { getStripeClient } from "#app/lib/stripe.ts";

export const prerender = false;

/**
 * Stripe's form sends the buyer here after a payment that needed another page,
 * such as one at a bank. This gives the license at once, and then leaves this
 * address, so a reload does not ask Stripe again. The next page is the sign-in,
 * because a bank can open another browser. It leads a buyer who is signed in to
 * the account.
 */
export const GET: APIRoute = async ({ cookies, request }) => {
  const url = new URL(request.url);
  const go = (path: string, flash?: Flash) => {
    if (flash) {
      setFlash(cookies, flash, url.protocol === "https:");
    }
    return new Response(null, { status: 303, headers: { location: path } });
  };
  const sessionId = url.searchParams.get("session_id");
  const stripe = getStripeClient();
  if (!stripe || !sessionId?.startsWith("cs_")) {
    return go(SIGN_IN_PATH, { problem: "payment" });
  }
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const database = getDatabase();
    const result = await completeCheckout({ database, stripe, session });
    // The account shows what remains.
    if (result.status === "ended") return go(SIGN_IN_PATH);
    if (result.status === "open") {
      return go(getRetryPath(session), { problem: "open" });
    }
    if (result.status === "ignored") {
      return go(SIGN_IN_PATH, { problem: "payment" });
    }
    const { status, membershipId } = result;
    const path = getPlaceHref(
      { view: "signIn", step: "email" },
      { membershipId },
    );
    const buyerId = session.metadata?.user_id;
    return go(path, { result: status, membershipId, buyerId });
  } catch (error) {
    // The webhook gives the license too, so the account can show it soon.
    logError("The return page could not fulfill a checkout:", error);
    return go(SIGN_IN_PATH, { problem: "unconfirmed" });
  }
};
