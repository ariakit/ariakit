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
import { listPrices, setPrice } from "../src/prices.ts";
import { price } from "../src/schema.ts";
import { createTestDatabase, readLog, staffEmail } from "./helpers.ts";
import type { StripeRequest } from "./stripe.ts";
import { createFakeStripe, stripeError } from "./stripe.ts";

// A Stripe account with no product yet, which numbers each new price.
function createStripeAccount() {
  const products = new Set<string>();
  let prices = 0;
  return createFakeStripe((request: StripeRequest) => {
    const product = request.path.match(/^\/v1\/products\/([\w-]+)$/)?.[1];
    if (request.method === "GET" && product) {
      return products.has(product)
        ? { id: product, object: "product" }
        : stripeError("resource_missing", 404);
    }
    if (request.path === "/v1/products") {
      products.add(request.body.id ?? "");
      return { id: request.body.id, object: "product" };
    }
    if (request.path === "/v1/prices") {
      prices += 1;
      return { id: `price_${prices}`, object: "price" };
    }
    return { id: request.path.split("/").at(-1), object: "price" };
  });
}

const reason = "The prices of this year.";

test("a new amount is a new Stripe price that takes the lookup key", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  const first = crypto.randomUUID();
  const usd = { license: "personal", currency: "usd", country: "" };

  expect(
    await setPrice(database, stripe, {
      ...usd,
      changeId: first,
      amount: "297",
      staffEmail,
      reason,
    }),
  ).toEqual({ ok: true });
  expect(requests).toEqual([
    expect.objectContaining({
      method: "GET",
      path: "/v1/products/ariakit-plus",
    }),
    expect.objectContaining({
      path: "/v1/products",
      body: { id: "ariakit-plus", name: "Ariakit Plus" },
    }),
    {
      method: "POST",
      path: "/v1/prices",
      body: {
        product: "ariakit-plus",
        currency: "usd",
        unit_amount: "29700",
        tax_behavior: "exclusive",
        lookup_key: "ariakit-plus-usd",
        transfer_lookup_key: "true",
      },
      idempotencyKey: `${first}-new`,
    },
  ]);

  requests.length = 0;
  const second = crypto.randomUUID();
  await setPrice(database, stripe, {
    ...usd,
    changeId: second,
    amount: "279.50",
    staffEmail,
    reason,
  });
  expect(requests.slice(1)).toEqual([
    expect.objectContaining({
      path: "/v1/prices",
      body: expect.objectContaining({
        unit_amount: "27950",
        lookup_key: "ariakit-plus-usd",
      }),
      idempotencyKey: `${second}-price_1`,
    }),
    // The old price stops selling.
    expect.objectContaining({
      path: "/v1/prices/price_1",
      body: { active: "false" },
    }),
  ]);
  // The row keeps its id, and the log keeps each amount.
  expect(await listPrices(database)).toEqual([
    expect.objectContaining({
      id: first,
      license: "personal",
      currency: "usd",
      country: null,
      amount: 27950,
      stripePriceId: "price_2",
      stripeProductId: "ariakit-plus",
    }),
  ]);
  expect(await readLog(database)).toEqual([
    expect.objectContaining({ action: "price", priceId: first, amount: 29700 }),
    expect.objectContaining({ action: "price", priceId: first, amount: 27950 }),
  ]);

  // The same amount again changes nothing, and asks nothing of Stripe.
  requests.length = 0;
  expect(
    await setPrice(database, stripe, {
      ...usd,
      changeId: crypto.randomUUID(),
      amount: "279.50",
      staffEmail,
      reason,
    }),
  ).toEqual({ ok: false, error: "unchanged" });
  expect(requests).toEqual([]);
});

test("a country has its own price beside the price of its currency", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  for (const [country, amount] of [
    ["", "267"],
    ["us", "297"],
  ] as const) {
    await setPrice(database, stripe, {
      license: "team",
      currency: "usd",
      country,
      amount,
      changeId: crypto.randomUUID(),
      staffEmail,
      reason,
    });
  }
  expect(
    requests
      .filter((request) => request.path === "/v1/prices")
      .map((request) => request.body.lookup_key),
  ).toEqual(["ariakit-plus-team-usd", "ariakit-plus-team-usd-us"]);
  expect(await listPrices(database)).toEqual([
    expect.objectContaining({ country: null, amount: 26700 }),
    expect.objectContaining({ country: "US", amount: 29700 }),
  ]);
});

test("a price that Stripe refuses or that the form gets wrong saves nothing", async () => {
  const database = await createTestDatabase();
  const refusing = createFakeStripe((request) =>
    request.path === "/v1/prices"
      ? stripeError("parameter_invalid_integer")
      : { id: "ariakit-plus", object: "product" },
  );
  const params = {
    license: "personal",
    currency: "eur",
    country: "",
    amount: "237",
    changeId: crypto.randomUUID(),
    staffEmail,
    reason,
  };
  expect(await setPrice(database, refusing.stripe, params)).toEqual({
    ok: false,
    error: "stripe",
  });
  expect(await setPrice(database, null, params)).toEqual({
    ok: false,
    error: "stripeKey",
  });
  const { stripe, requests } = createStripeAccount();
  for (const [field, value, error] of [
    ["amount", "237,50", "amount"],
    ["amount", "0", "amount"],
    ["amount", "1.005", "amount"],
    ["country", "USA", "country"],
    ["currency", "jpy", "form"],
    ["license", "company", "form"],
    ["reason", " ", "reason"],
  ] as const) {
    expect(
      await setPrice(database, stripe, { ...params, [field]: value }),
    ).toEqual({ ok: false, error });
  }
  expect(requests).toEqual([]);
  expect(await listPrices(database)).toEqual([]);
  expect(await readLog(database)).toEqual([]);
});

test("a price that loses a race to another change stops selling in Stripe", async () => {
  const database = await createTestDatabase();
  const { stripe } = createStripeAccount();
  const usd = {
    license: "personal",
    currency: "usd",
    country: "",
    staffEmail,
    reason,
  };
  await setPrice(database, stripe, {
    ...usd,
    amount: "297",
    changeId: crypto.randomUUID(),
  });
  // Another staff person saves a price while Stripe creates this one.
  const racing = createFakeStripe(async (request) => {
    if (request.path === "/v1/prices") {
      await database.update(price).set({ stripePriceId: "price_other" });
      return { id: "price_late", object: "price" };
    }
    return { id: request.path.split("/").at(-1), object: "price" };
  });
  expect(
    await setPrice(database, racing.stripe, {
      ...usd,
      amount: "279",
      changeId: crypto.randomUUID(),
    }),
  ).toEqual({ ok: false, error: "unchanged" });
  expect(racing.requests.at(-1)).toEqual(
    expect.objectContaining({
      path: "/v1/prices/price_late",
      body: { active: "false" },
    }),
  );
  expect(await listPrices(database)).toEqual([
    expect.objectContaining({ amount: 29_700, stripePriceId: "price_other" }),
  ]);
});

test("a price form that lost a race makes a new price when sent again", async () => {
  const database = await createTestDatabase();
  const { stripe } = createStripeAccount();
  const usd = {
    license: "personal",
    currency: "usd",
    country: "",
    staffEmail,
    reason,
  };
  await setPrice(database, stripe, {
    ...usd,
    amount: "297",
    changeId: crypto.randomUUID(),
  });
  // Another staff person saves a price while Stripe creates the first price of
  // this form, which then stops selling.
  let prices = 0;
  const racing = createFakeStripe(async (request) => {
    if (request.path === "/v1/prices") {
      prices += 1;
      if (prices > 1) return { id: "price_new", object: "price" };
      await database.update(price).set({ stripePriceId: "price_other" });
      return { id: "price_late", object: "price" };
    }
    return { id: request.path.split("/").at(-1), object: "price" };
  });
  const lost = { ...usd, amount: "279", changeId: crypto.randomUUID() };
  expect(await setPrice(database, racing.stripe, lost)).toEqual({
    ok: false,
    error: "unchanged",
  });
  // The same form, sent again before Stripe forgets its key.
  expect(await setPrice(database, racing.stripe, lost)).toEqual({ ok: true });
  expect(await listPrices(database)).toEqual([
    expect.objectContaining({ amount: 27_900, stripePriceId: "price_new" }),
  ]);
  expect(racing.requests.at(-1)).toEqual(
    expect.objectContaining({
      path: "/v1/prices/price_other",
      body: { active: "false" },
    }),
  );
});

test("the same price form sent twice at once keeps the saved price", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  const params = {
    license: "personal",
    currency: "usd",
    country: "",
    amount: "297",
    changeId: crypto.randomUUID(),
    staffEmail,
    reason,
  };
  const results = await Promise.all([
    setPrice(database, stripe, params),
    setPrice(database, stripe, params),
  ]);
  expect(results).toEqual(
    expect.arrayContaining([{ ok: true }, { ok: false, error: "sent" }]),
  );
  const [saved] = await listPrices(database);
  expect(saved?.stripePriceId).toBe("price_1");
  // Nothing turned the saved price off.
  expect(requests.filter((request) => request.body.active === "false")).toEqual(
    [],
  );
  expect(await readLog(database)).toHaveLength(1);
});

test("a price form sent twice around another change keeps one price", async () => {
  const database = await createTestDatabase();
  const { stripe } = createStripeAccount();
  const usd = {
    license: "personal",
    currency: "usd",
    country: "",
    staffEmail,
    reason,
  };
  await setPrice(database, stripe, {
    ...usd,
    amount: "297",
    changeId: crypto.randomUUID(),
  });
  const form = { ...usd, amount: "279", changeId: crypto.randomUUID() };
  // While Stripe creates the price of the first send, another staff person
  // saves a price, and the second send of the form reads it and saves first.
  let prices = 0;
  let second: unknown;
  const racing = createFakeStripe(async (request) => {
    if (request.path === "/v1/prices") {
      prices += 1;
      if (prices > 1) return { id: "price_new", object: "price" };
      await database.update(price).set({ stripePriceId: "price_other" });
      second = await setPrice(database, racing.stripe, form);
      return { id: "price_late", object: "price" };
    }
    return { id: request.path.split("/").at(-1), object: "price" };
  });
  expect(await setPrice(database, racing.stripe, form)).toEqual({
    ok: false,
    error: "sent",
  });
  expect(second).toEqual({ ok: true });
  expect(await listPrices(database)).toEqual([
    expect.objectContaining({ amount: 27_900, stripePriceId: "price_new" }),
  ]);
  // The price of the first send stops selling.
  expect(racing.requests.at(-1)).toEqual(
    expect.objectContaining({
      path: "/v1/prices/price_late",
      body: { active: "false" },
    }),
  );
  expect(await readLog(database)).toHaveLength(2);
});

test("a price form sent again changes nothing, whatever its values", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  const usd = {
    license: "personal",
    currency: "usd",
    country: "",
    staffEmail,
    reason,
  };
  const first = { ...usd, amount: "297", changeId: crypto.randomUUID() };
  await setPrice(database, stripe, first);
  await setPrice(database, stripe, {
    ...usd,
    amount: "300",
    changeId: crypto.randomUUID(),
  });
  requests.length = 0;
  // Such as the form page restored by the back button and sent again, also with
  // other values. Stripe would answer it with its first price.
  for (const values of [
    {},
    { amount: "279" },
    { currency: "eur" },
    { country: "US" },
    { license: "team" },
  ]) {
    expect(await setPrice(database, stripe, { ...first, ...values })).toEqual({
      ok: false,
      error: "sent",
    });
  }
  expect(requests).toEqual([]);
  expect(await listPrices(database)).toEqual([
    expect.objectContaining({ amount: 30_000, stripePriceId: "price_2" }),
  ]);
  expect(await readLog(database)).toHaveLength(2);
});
