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
import { startCheckout } from "#app/lib/checkout.ts";
import { isLicense } from "#app/lib/license.ts";
import { getCountry } from "#app/lib/offer.ts";
import {
  getDatabase,
  getRequestUser,
  isSameOrigin,
} from "#app/lib/plus.server.ts";
import { privateJson } from "#app/lib/private-route.ts";
import { getStripeClient } from "#app/lib/stripe.ts";

export const prerender = false;

/**
 * Starts the payment of a license for the person who is signed in. The answer
 * has what the checkout page needs for Stripe's form, and the amount that the
 * buyer pays before tax.
 */
export const POST: APIRoute = async ({ request }) => {
  if (!isSameOrigin(request)) {
    return privateJson({ error: "origin" }, { status: 403 });
  }
  const { user, headers } = await getRequestUser(request);
  if (!user) {
    return privateJson({ error: "signedOut" }, { status: 401, headers });
  }
  const body: unknown = await request.json().catch(() => null);
  const license =
    body && typeof body === "object" && "license" in body ? body.license : null;
  const code =
    body && typeof body === "object" && "code" in body ? body.code : null;
  if (!isLicense(license)) {
    return privateJson({ error: "license" }, { status: 400, headers });
  }
  // The buyer can sign in with another account in another tab. The license must
  // go to the one that the page shows.
  const userId =
    body && typeof body === "object" && "userId" in body ? body.userId : null;
  if (userId !== user.id) {
    return privateJson({ error: "account" }, { status: 409, headers });
  }
  const stripe = getStripeClient();
  const publishableKey = env.STRIPE_PUBLISHABLE_KEY;
  if (!stripe || !publishableKey) {
    console.error("Stripe is not configured");
    return privateJson({ error: "unavailable" }, { status: 503, headers });
  }
  const result = await startCheckout({
    database: getDatabase(),
    stripe,
    user,
    license,
    country: getCountry(request),
    code: typeof code === "string" ? code : null,
    origin: new URL(request.url).origin,
  });
  if (!result.ok) {
    const status = result.error === "stripe" ? 502 : 409;
    return privateJson({ error: result.error }, { status, headers });
  }
  return privateJson(
    {
      sessionId: result.sessionId,
      clientSecret: result.clientSecret,
      publishableKey,
      offer: result.offer,
    },
    { headers },
  );
};
