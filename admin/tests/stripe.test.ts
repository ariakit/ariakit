/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { getStripe } from "../src/stripe.ts";
import { createFakeStripe } from "./stripe.ts";

const env = {
  STRIPE_SECRET_KEY: "rk_live_fake",
  PREVIEW_STRIPE_SECRET_KEY: "rk_test_fake",
};

test("a development build never changes the live Stripe account", () => {
  expect(getStripe("production", env, true)).toBeNull();
  expect(getStripe("preview", env, true)).not.toBeNull();
  expect(getStripe("production", env, false)).not.toBeNull();
  expect(getStripe("preview", {}, false)).toBeNull();
});

test("the fake Stripe answers two sends of one key at once with one answer", async () => {
  let prices = 0;
  const { stripe } = createFakeStripe(() => {
    prices += 1;
    return { id: `price_${prices}`, object: "price" };
  });
  const create = () =>
    stripe.prices.create(
      { currency: "usd", unit_amount: 100, product: "product" },
      { idempotencyKey: "key" },
    );
  const [first, second] = await Promise.all([create(), create()]);
  expect(first.id).toBe("price_1");
  expect(second.id).toBe("price_1");
  expect(prices).toBe(1);
});

test("the fake Stripe runs a failed answer again for its next send", async () => {
  let calls = 0;
  // The answer fails after the request started, as a network error would.
  const { stripe } = createFakeStripe(async () => {
    calls += 1;
    if (calls === 1) throw new Error("No connection");
    return { id: "price_1", object: "price" };
  });
  // The client sends the request again with the same key after the error.
  const created = await stripe.prices.create(
    { currency: "usd", unit_amount: 100, product: "product" },
    { idempotencyKey: "key" },
  );
  expect(created.id).toBe("price_1");
  expect(calls).toBe(2);
});
