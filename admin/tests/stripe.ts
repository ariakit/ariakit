/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createStripe } from "../src/stripe.ts";

/** A request that the Stripe client sent, as Stripe would read it. */
export interface StripeRequest {
  method: string;
  /** The path with its query, such as `/v1/products/ariakit-plus`. */
  path: string;
  /** The form fields of the body, such as `unit_amount`. */
  body: Record<string, string>;
  idempotencyKey: string | null;
}

/** An error answer of Stripe, such as for a missing object. */
export function stripeError(code: string, status = 400) {
  return Response.json(
    { error: { type: "invalid_request_error", code, message: code } },
    { status },
  );
}

/**
 * A Stripe client of the real SDK whose requests go to `answer` and not to
 * Stripe. `answer` returns the JSON of the answer, or a `Response` for an
 * error. The tests read what the client sent in `requests`. A request with an
 * idempotency key that came before, also while the first is in progress, gets
 * the same answer, as from Stripe.
 */
export function createFakeStripe(answer: (request: StripeRequest) => unknown) {
  const requests: StripeRequest[] = [];
  // Stripe answers a request with a key that it saw before with the first
  // answer, and does nothing more. The map holds the answer before it ends, so
  // two sends at once also get one answer.
  const answers = new Map<string, Promise<Response>>();
  const fetchFunction: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : "";
    const request: StripeRequest = {
      method: init?.method ?? "GET",
      path: `${url.pathname}${url.search}`,
      body: Object.fromEntries(new URLSearchParams(body)),
      idempotencyKey: new Headers(init?.headers).get("idempotency-key"),
    };
    requests.push(request);
    const key = request.idempotencyKey;
    const saved = key && answers.get(key);
    if (saved) return (await saved).clone();
    const response = Promise.resolve(answer(request)).then((result) =>
      result instanceof Response ? result : Response.json(result),
    );
    if (key) {
      answers.set(key, response);
      // A request that fails can be sent again.
      response.catch(() => answers.delete(key));
    }
    return (await response).clone();
  };
  return { stripe: createStripe("sk_test_fake", fetchFunction), requests };
}
