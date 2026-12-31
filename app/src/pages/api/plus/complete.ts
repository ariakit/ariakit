/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  completeCheckout,
  completeForBuyer,
} from "#app/lib/complete-checkout.ts";
import {
  getDatabase,
  getRequestUser,
  isSameOrigin,
} from "#app/lib/plus.server.ts";
import { privateJson, privateRoute } from "#app/lib/private-route.ts";
import { getStripeClient } from "#app/lib/stripe.ts";

export const prerender = false;

/**
 * Gives the license of a payment that ended on the checkout page, and answers
 * with the account that has it.
 */
export const POST = privateRoute(async ({ request }) => {
  if (!isSameOrigin(request)) {
    return privateJson({ error: "origin" }, { status: 403 });
  }
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const body: unknown = await request.json().catch(() => null);
  const sessionId =
    body && typeof body === "object" && "sessionId" in body
      ? body.sessionId
      : null;
  const stripe = getStripeClient();
  if (!stripe || typeof sessionId !== "string") {
    return privateJson({ error: "session" }, { status: 400, headers });
  }
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const params = { database: getDatabase(), stripe, session };
  if (session.metadata?.user_id !== user.id) {
    // The license goes to the buyer in any case, but only the buyer may see it.
    await completeCheckout(params);
    return privateJson({ error: "session" }, { status: 409, headers });
  }
  const answer = await completeForBuyer({ ...params, user });
  if (!answer) {
    // The page then goes to the return page, which asks Stripe again.
    return privateJson({ error: "license" }, { status: 409, headers });
  }
  return privateJson(answer, { headers });
});
