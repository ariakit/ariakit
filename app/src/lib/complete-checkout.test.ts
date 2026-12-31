/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";
import { user } from "./auth-schema.ts";
import { completeForBuyer } from "./complete-checkout.ts";
import type { QueryHook } from "./database.test-helper.ts";
import { createDatabase } from "./database.test-helper.ts";
import { fulfillAndSettle } from "./fulfillment.ts";
import { createFakeStripe } from "./stripe.test-helper.ts";

const ada = { id: "ada", email: "ada@example.com", emailVerified: true };

/** A Stripe account with one session, whose payment waits until it is paid. */
async function createCheckout(client: DatabaseSync, onQuery?: QueryHook) {
  const database = createDatabase(client, onQuery);
  await database.insert(user).values({ ...ada, name: "" });
  const state = { paid: false, complete: true };
  const { stripe, requests } = createFakeStripe(({ path }) => {
    if (path === "/v1/payment_intents/pi_1") {
      return { id: "pi_1", object: "payment_intent", latest_charge: null };
    }
    return {
      id: "cs_1",
      object: "checkout.session",
      status: state.complete ? "complete" : "open",
      payment_status: state.paid ? "paid" : "unpaid",
      payment_intent: "pi_1",
      currency: "usd",
      amount_subtotal: 26700,
      metadata: { user_id: "ada", license: "personal" },
    };
  });
  const getParams = async () => {
    const session = await stripe.checkout.sessions.retrieve("cs_1");
    requests.length = 0;
    return { database, stripe, session, user: ada };
  };
  return { state, requests, getParams };
}

test("the buyer gets the account with the license of the payment", async () => {
  using client = new DatabaseSync(":memory:");
  const { state, requests, getParams } = await createCheckout(client);
  state.complete = false;
  expect(await completeForBuyer(await getParams())).toBe(null);

  state.complete = true;
  const params = await getParams();
  // The bank confirms the payment right after the page read the session. The
  // answer must not mix the two states.
  state.paid = true;
  expect(await completeForBuyer(params)).toMatchObject({
    status: "processing",
    membershipId: "cs_1",
    account: { memberships: [{ id: "cs_1", pending: true }] },
  });
  expect(requests).toEqual([]);

  expect(await completeForBuyer(await getParams())).toMatchObject({
    status: "paid",
    membershipId: "personal",
    account: { memberships: [{ id: "personal" }] },
  });
});

test("nobody tells the buyer to wait for a payment that ended", async () => {
  using client = new DatabaseSync(":memory:");
  let runWebhook: (() => Promise<unknown>) | null = null;
  const checkout = await createCheckout(client, async (time, sql) => {
    if (time !== "after") return;
    if (!sql.startsWith('insert into "pending_checkout"')) return;
    const run = runWebhook;
    runWebhook = null;
    await run?.();
  });
  const { state, getParams } = checkout;
  const params = await getParams();
  state.paid = true;
  const event = await getParams();
  runWebhook = () => fulfillAndSettle(event);
  expect(await completeForBuyer(params)).toBe(null);
  expect(runWebhook).toBe(null);
});
