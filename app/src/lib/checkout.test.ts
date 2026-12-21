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
import { expect, test, vi } from "vitest";
import { user } from "./auth-schema.ts";
import { getPlusAccount, startCheckout } from "./checkout.ts";
import { createDatabase } from "./database.test-helper.ts";
import { price, promotion, purchase, seat, team } from "./db-schema.ts";
import type { StripeRequest } from "./stripe.test-helper.ts";
import { createFakeStripe, stripeError } from "./stripe.test-helper.ts";

type Database = ReturnType<typeof createDatabase>;

const ada = { id: "ada", email: "ada@example.com" };

async function addPrices(database: Database) {
  await database.insert(user).values({ ...ada, name: "" });
  await database.insert(price).values([
    {
      license: "personal",
      currency: "usd",
      amount: 26700,
      stripePriceId: "price_personal",
      stripeProductId: "prod_personal",
    },
    {
      license: "team",
      currency: "usd",
      amount: 78900,
      stripePriceId: "price_team",
      stripeProductId: "prod_team",
    },
  ]);
}

// Stripe answers a new session with its amounts before tax, which it does not
// know until the buyer enters an address.
function answerSession(request: StripeRequest) {
  const discounted = !!request.body["discounts[0][promotion_code]"];
  return {
    id: "cs_1",
    object: "checkout.session",
    client_secret: "cs_1_secret",
    currency: "usd",
    amount_subtotal: 26700,
    total_details: { amount_discount: discounted ? 5340 : 0 },
  };
}

function start(
  database: Database,
  stripe: ReturnType<typeof createFakeStripe>["stripe"],
  params: { license?: "personal" | "team"; code?: string } = {},
) {
  return startCheckout({
    database,
    stripe,
    user: ada,
    license: params.license ?? "personal",
    country: "BR",
    code: params.code ?? null,
    origin: "https://pr-1.preview.ariakit.com",
  });
}

test("a checkout pays the price of the country in Stripe's form", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  const { stripe, requests } = createFakeStripe(answerSession);

  expect(await start(database, stripe)).toEqual({
    ok: true,
    clientSecret: "cs_1_secret",
    offer: {
      license: "personal",
      currency: "usd",
      amount: 26700,
      total: 26700,
      promotion: null,
    },
  });
  expect(requests).toEqual([
    {
      method: "POST",
      path: "/v1/checkout/sessions",
      query: {},
      body: {
        ui_mode: "form",
        mode: "payment",
        "line_items[0][price]": "price_personal",
        "line_items[0][quantity]": "1",
        "automatic_tax[enabled]": "true",
        "tax_id_collection[enabled]": "true",
        "invoice_creation[enabled]": "true",
        // A first purchase makes a customer only when the buyer pays.
        customer_creation: "always",
        customer_email: "ada@example.com",
        "metadata[user_id]": "ada",
        "metadata[license]": "personal",
        "payment_intent_data[metadata][user_id]": "ada",
        "payment_intent_data[metadata][license]": "personal",
        // Stripe writes the id of the session in place of the braces.
        return_url:
          "https://pr-1.preview.ariakit.com/plus/checkout/complete/?session_id={CHECKOUT_SESSION_ID}",
      },
    },
  ]);
});

test("a checkout applies the best promotion, and the buyer's customer", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database.insert(promotion).values([
    { id: "sale", percentOff: 10, stripePromotionCodeId: "promo_sale" },
    {
      id: "ada",
      percentOff: 20,
      userId: "ada",
      stripePromotionCodeId: "promo_ada",
    },
  ]);
  // A team bought before has the customer of Ada.
  await database.insert(purchase).values({
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_0",
    stripeCustomerId: "cus_ada",
    license: "team",
  });
  const { stripe, requests } = createFakeStripe(answerSession);

  const result = await start(database, stripe);

  expect(result).toMatchObject({
    ok: true,
    offer: { amount: 26700, total: 21360, promotion: { percentOff: 20 } },
  });
  expect(requests[0]?.body).toMatchObject({
    "discounts[0][promotion_code]": "promo_ada",
    customer: "cus_ada",
    "customer_update[name]": "auto",
    "customer_update[address]": "auto",
    "metadata[promotion_id]": "ada",
  });
  expect(requests[0]?.body).not.toHaveProperty("customer_creation");
});

test("a promotion that Stripe refuses leaves the price as it is", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database.insert(promotion).values({
    id: "sale",
    percentOff: 20,
    stripePromotionCodeId: "promo_sale",
  });
  const { stripe, requests } = createFakeStripe((request) => {
    if (request.body["discounts[0][promotion_code]"]) {
      // Stripe's answer in test mode names a code and no parameter.
      return stripeError({ code: "promotion_code_inactive" });
    }
    return answerSession(request);
  });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(await start(database, stripe)).toMatchObject({
    ok: true,
    offer: { total: 26700, promotion: null },
  });
  expect(requests).toHaveLength(2);
  expect(requests[1]?.body).not.toHaveProperty("metadata[promotion_id]");
  // The log names the promotion, so staff can end it.
  expect(log).toHaveBeenCalledWith(
    "Stripe refused a promotion",
    "sale",
    expect.anything(),
  );
  log.mockRestore();
});

test("a person with a personal license buys only teams", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database.insert(purchase).values({
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_0",
  });
  const { stripe, requests } = createFakeStripe(answerSession);

  expect(await start(database, stripe)).toEqual({ ok: false, error: "owned" });
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
  });
  expect(requests).toHaveLength(1);
});

test("a checkout with no price yet pays nothing", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database.insert(user).values({ ...ada, name: "" });
  const { stripe, requests } = createFakeStripe(answerSession);
  expect(await start(database, stripe)).toEqual({
    ok: false,
    error: "unavailable",
  });
  expect(requests).toEqual([]);
});

test("a checkout that Stripe refuses answers with the error of Stripe", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { stripe } = createFakeStripe(() =>
    stripeError({ param: "line_items" }),
  );
  expect(await start(database, stripe)).toEqual({ ok: false, error: "stripe" });
  expect(log).toHaveBeenCalledWith(
    "Stripe refused a Checkout Session",
    expect.anything(),
  );
  log.mockRestore();
});

test("the account shows its licenses, its active teams, and its billing", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database.insert(user).values([
    { ...ada, name: "" },
    { id: "bob", name: "", email: "bob@example.com" },
  ]);
  expect(await getPlusAccount(database, "ada")).toEqual({
    personal: false,
    teams: [],
    billing: false,
  });
  await database.insert(purchase).values([
    { id: "mine", userId: "ada", grantReason: "A gift" },
    {
      id: "active",
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_1",
      stripeCustomerId: "cus_ada",
      license: "team",
    },
    {
      id: "ended",
      userId: "bob",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_2",
      license: "team",
      status: "refunded",
    },
  ]);
  await database.insert(team).values([
    { id: "a", name: "Ada's team", ownerId: "ada", purchaseId: "active" },
    { id: "b", name: "Bob's team", ownerId: "bob", purchaseId: "ended" },
  ]);
  await database.insert(seat).values([
    { teamId: "a", userId: "bob" },
    { teamId: "b", userId: "ada" },
  ]);
  expect(await getPlusAccount(database, "ada")).toEqual({
    personal: true,
    teams: [{ id: "a", name: "Ada's team", owner: true, seat: false }],
    billing: true,
  });
  expect(await getPlusAccount(database, "bob")).toEqual({
    personal: false,
    teams: [{ id: "a", name: "Ada's team", owner: false, seat: true }],
    billing: false,
  });
});
