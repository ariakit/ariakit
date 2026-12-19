/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { APIContext } from "astro";
import { moduleResolve } from "import-meta-resolve";
import { Stripe } from "stripe";
import { beforeEach, expect, test, vi } from "vitest";
import { POST } from "../pages/api/stripe-webhook.ts";

const webhookSecret = "test-webhook-secret";

const plusStore = vi.hoisted(() => new Map<string, unknown>());

vi.mock("cloudflare:workers", () => ({
  env: {
    STRIPE_SECRET_KEY: "test-secret-key",
    STRIPE_WEBHOOK_SECRET: "test-webhook-secret",
    PLUS: {
      put: async (key: string, _: string, options: { metadata: unknown }) => {
        plusStore.set(key, options.metadata);
      },
    },
  },
}));

// Vitest resolves the Node build of Stripe. The Worker gets another build,
// which checks signatures only asynchronously.
vi.mock("stripe", () => {
  const conditions = new Set(["workerd", "import"]);
  const url = moduleResolve("stripe", new URL(import.meta.url), conditions);
  return import(url.href);
});

interface SendEventParams {
  type: Stripe.Event.Type;
  object: object;
  secret?: string;
}

async function sendEvent({
  type,
  object,
  secret = webhookSecret,
}: SendEventParams) {
  const payload = JSON.stringify({ id: "evt_test", type, data: { object } });
  const signature = await Stripe.webhooks.generateTestHeaderStringAsync({
    payload,
    secret,
  });
  const request = new Request("https://example.com/api/stripe-webhook", {
    method: "POST",
    body: payload,
    headers: { "stripe-signature": signature },
  });
  // The route reads only the request from its context.
  return POST({ request } as APIContext);
}

const price = {
  id: "price_test",
  lookup_key: "ariakit-plus-usd",
  active: true,
  unit_amount: 100,
  currency: "usd",
  product: "prod_test",
};

beforeEach(() => {
  plusStore.clear();
});

test("store the price of a signed event", async () => {
  const response = await sendEvent({ type: "price.created", object: price });
  expect(response.status).toBe(200);
  expect(plusStore.get("price:ariakit-plus-usd")).toMatchObject({
    id: "price_test",
    amount: 100,
  });
});

test("reject an event signed with another secret", async () => {
  const response = await sendEvent({
    type: "price.created",
    object: price,
    secret: "another-secret",
  });
  expect(response.status).toBe(400);
  expect(plusStore.size).toBe(0);
});

test("ask Stripe to send a payment event again", async () => {
  const response = await sendEvent({
    type: "checkout.session.completed",
    object: { id: "cs_test" },
  });
  expect(response.status).toBe(503);
});
