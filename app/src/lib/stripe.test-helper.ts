/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// oxlint-disable-next-line no-named-as-default
import Stripe from "stripe";

/** A request that the Stripe client sent, as Stripe would read it. */
export interface StripeRequest {
  method: string;
  /** The path without its query, such as `/v1/charges/ch_1`. */
  path: string;
  query: Record<string, string>;
  /** The form fields of the body, such as `line_items[0][price]`. */
  body: Record<string, string>;
  /** The idempotency key, when the client sent one. */
  idempotencyKey?: string;
}

export interface StripeErrorParams {
  code?: string;
  param?: string;
}

/**
 * An error answer of Stripe, such as for a refused parameter. Some errors name
 * a code and no parameter, such as `promotion_code_inactive`.
 */
export function stripeError({ code, param }: StripeErrorParams) {
  return Response.json(
    {
      error: {
        type: "invalid_request_error",
        ...(code && { code }),
        ...(param && { param }),
        message: code ?? param ?? "Invalid request",
      },
    },
    { status: 400 },
  );
}

/**
 * A Stripe client of the real SDK whose requests go to `answer` and not to
 * Stripe. `answer` returns the JSON of the answer, or a `Response` for an
 * error. The tests read what the client sent in `requests`.
 */
export function createFakeStripe(
  answer: (request: StripeRequest) => unknown = () => ({}),
) {
  const requests: StripeRequest[] = [];
  const fetchFunction: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : "";
    const idempotencyKey = new Headers(init?.headers).get("idempotency-key");
    const request: StripeRequest = {
      method: init?.method ?? "GET",
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: Object.fromEntries(new URLSearchParams(body)),
      ...(idempotencyKey && { idempotencyKey }),
    };
    requests.push(request);
    const result = await answer(request);
    return result instanceof Response ? result : Response.json(result);
  };
  const stripe = new Stripe("sk_test_fake", {
    httpClient: Stripe.createFetchHttpClient(fetchFunction),
    maxNetworkRetries: 0,
  });
  return { stripe, requests };
}
