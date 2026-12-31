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
import {
  getCustomerId,
  getPageOffers,
  getRetryPath,
  settlePendingCheckouts,
  startCheckout,
} from "./checkout.ts";
import { createDatabase } from "./database.test-helper.ts";
import {
  customer,
  pendingCheckout,
  price,
  promotion,
  purchase,
  team,
} from "./db-schema.ts";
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
  const code = request.body["discounts[0][promotion_code]"];
  // The other promotions of these tests take 20% off.
  const percentOff = code === "promo_free" ? 100 : code ? 20 : 0;
  const team = request.body["line_items[0][price]"] === "price_team";
  const amount = request.body["line_items[0][price_data][unit_amount]"];
  const subtotal = amount ? Number(amount) : team ? 78900 : 26700;
  return {
    id: "cs_1",
    object: "checkout.session",
    client_secret: "cs_1_secret",
    currency: "usd",
    amount_subtotal: subtotal,
    total_details: { amount_discount: (subtotal * percentOff) / 100 },
  };
}

interface FakeSession {
  id: string;
  license: string;
  /** The code in the link of the buyer. */
  code?: string;
  /** The personal purchase that lowered the price. */
  credit?: string;
  status: "open" | "complete" | "expired";
  /** In seconds, as Stripe writes it. */
  created: number;
  paymentStatus?: "paid" | "unpaid";
  /**
   * The status of its payment intent, such as `processing`. The id of the
   * payment intent is `pi_` and the id of the session.
   */
  paymentIntent?: string;
}

const NOW = 1_800_000_000;

/**
 * A Stripe account that keeps the Checkout Sessions of one customer, so a test
 * can read which ones are open. `answer` can answer a request first.
 */
function createCheckoutAccount(
  sessions: FakeSession[] = [],
  answer?: (request: StripeRequest) => unknown,
) {
  let next = sessions.length + 1;
  return createFakeStripe(async (request) => {
    const answered = await answer?.(request);
    if (answered !== undefined) return answered;
    const { method, path } = request;
    if (method === "POST" && path === "/v1/customers") {
      return { id: "cus_new", object: "customer" };
    }
    const customerId = /^\/v1\/customers\/(\w+)$/.exec(path)?.[1];
    if (method === "GET" && customerId) {
      return { id: customerId, object: "customer" };
    }
    if (method === "GET" && path === "/v1/checkout/sessions") {
      const data = sessions
        .filter((session) => session.status === request.query.status)
        .map((session) => ({
          id: session.id,
          object: "checkout.session",
          status: session.status,
          created: session.created,
          metadata: {
            license: session.license,
            credit_purchase_id: session.credit,
          },
          payment_status: session.paymentStatus ?? "unpaid",
          payment_intent: session.paymentIntent
            ? {
                id: `pi_${session.id}`,
                object: "payment_intent",
                status: session.paymentIntent,
              }
            : null,
        }));
      return { object: "list", has_more: false, data };
    }
    if (method === "POST" && path === "/v1/checkout/sessions") {
      const id = `cs_${next++}`;
      const license = request.body["metadata[license]"] ?? "";
      sessions.push({
        id,
        license,
        code: request.body["metadata[code]"],
        credit: request.body["metadata[credit_purchase_id]"],
        status: "open",
        created: NOW,
      });
      return { ...answerSession(request), id, client_secret: `${id}_secret` };
    }
    const sessionId = /^\/v1\/checkout\/sessions\/(\w+)$/.exec(path)?.[1];
    if (method === "GET" && sessionId) {
      const session = sessions.find((item) => item.id === sessionId);
      if (!session) return stripeError({ code: "resource_missing" });
      return {
        id: session.id,
        object: "checkout.session",
        status: session.status,
        metadata: { license: session.license, code: session.code },
      };
    }
    const expired = /^\/v1\/checkout\/sessions\/(\w+)\/expire$/.exec(path);
    if (method === "POST" && expired) {
      const session = sessions.find((item) => item.id === expired[1]);
      if (session) {
        session.status = "expired";
      }
      return { id: expired[1], object: "checkout.session", status: "expired" };
    }
    return new Response("Not found", { status: 404 });
  });
}

function getPaths(requests: StripeRequest[]) {
  return requests.map((request) => {
    const status = request.query.status ? ` ${request.query.status}` : "";
    return `${request.method} ${request.path}${status}`;
  });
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
  const { stripe, requests } = createCheckoutAccount();

  expect(await start(database, stripe)).toEqual({
    ok: true,
    sessionId: "cs_1",
    clientSecret: "cs_1_secret",
    offer: {
      license: "personal",
      currency: "usd",
      amount: 26700,
      credit: 0,
      total: 26700,
      promotion: null,
    },
  });
  expect(getPaths(requests)).toEqual([
    "POST /v1/customers",
    "POST /v1/checkout/sessions",
    "GET /v1/checkout/sessions open",
    "GET /v1/checkout/sessions complete",
  ]);
  // The first checkout of an account makes its customer, once.
  expect(requests[0]).toMatchObject({
    body: { email: "ada@example.com", "metadata[user_id]": "ada" },
  });
  expect(await getCustomerId(database, "ada")).toBe("cus_new");
  expect(requests[1]?.body).toEqual({
    ui_mode: "form",
    mode: "payment",
    "line_items[0][price]": "price_personal",
    "line_items[0][quantity]": "1",
    "automatic_tax[enabled]": "true",
    "tax_id_collection[enabled]": "true",
    "invoice_creation[enabled]": "true",
    customer: "cus_new",
    "customer_update[name]": "auto",
    "customer_update[address]": "auto",
    "metadata[user_id]": "ada",
    "metadata[license]": "personal",
    "payment_intent_data[metadata][user_id]": "ada",
    "payment_intent_data[metadata][license]": "personal",
    // Without this, only a setting in the dashboard sends the receipt.
    "payment_intent_data[receipt_email]": "ada@example.com",
    // Stripe writes the id of the session in place of the braces.
    return_url:
      "https://pr-1.preview.ariakit.com/plus/checkout/complete/?session_id={CHECKOUT_SESSION_ID}",
  });
});

test("a checkout applies the best promotion, and the customer of the account", async () => {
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
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  const { stripe, requests } = createCheckoutAccount();

  const result = await start(database, stripe, { license: "team" });

  expect(result).toMatchObject({
    ok: true,
    offer: {
      amount: 78900,
      total: 63120,
      promotion: expect.objectContaining({ percentOff: 20 }),
    },
  });
  // A team checkout does not touch other sessions.
  expect(getPaths(requests)).toEqual([
    "GET /v1/customers/cus_ada",
    "POST /v1/checkout/sessions",
  ]);
  expect(requests[1]?.body).toMatchObject({
    "discounts[0][promotion_code]": "promo_ada",
    customer: "cus_ada",
    "customer_update[name]": "auto",
    "customer_update[address]": "auto",
    "metadata[promotion_id]": "ada",
  });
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
  const { stripe, requests } = createCheckoutAccount([], (request) => {
    if (request.body["discounts[0][promotion_code]"]) {
      // Stripe's answer in test mode names a code and no parameter.
      return stripeError({ code: "promotion_code_inactive" });
    }
    return undefined;
  });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(await start(database, stripe)).toMatchObject({
    ok: true,
    offer: { total: 26700, promotion: null },
  });
  const created = requests.filter(
    (request) =>
      request.method === "POST" && request.path === "/v1/checkout/sessions",
  );
  expect(created).toHaveLength(2);
  expect(created[1]?.body).not.toHaveProperty("metadata[promotion_id]");
  // The log names the promotion, so staff can end it.
  expect(log.mock.calls).toEqual([
    ["Stripe refused the promotion sale: promotion_code_inactive"],
  ]);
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
  const { stripe, requests } = createCheckoutAccount();

  expect(await start(database, stripe)).toEqual({ ok: false, error: "owned" });
  expect(requests).toEqual([]);
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
  });
});

/** Ada paid $267 for a personal license, and $56.07 of tax. */
async function addPersonalPurchase(
  database: Database,
  fields: Partial<typeof purchase.$inferInsert> = {},
) {
  await database.insert(purchase).values({
    id: "personal",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_personal",
    amount: 26700,
    currency: "usd",
    ...fields,
  });
}

interface CreditAccountParams {
  /** What Stripe gave back of `pi_personal`, with tax. */
  refunded?: number;
  /** The status of each dispute of `pi_personal`. */
  disputes?: string[];
  /** Whether Stripe fails to read a payment. */
  failing?: boolean;
  /** A promotion code that ended in Stripe. */
  refusedPromotion?: string;
  /** Runs while Stripe creates a session. */
  onSession?: () => Promise<void>;
}

/** A Stripe account that also has the personal payments of Ada. */
function createCreditAccount(
  sessions: FakeSession[] = [],
  {
    refunded = 0,
    disputes = [],
    failing = false,
    refusedPromotion = "",
    onSession = async () => {},
  }: CreditAccountParams = {},
) {
  return createCheckoutAccount(sessions, async (request) => {
    const { method, path } = request;
    const payment = /^\/v1\/payment_intents\/pi_(\w+)$/.exec(path)?.[1];
    if (payment) {
      if (failing) return stripeError({ code: "rate_limit" });
      return {
        id: `pi_${payment}`,
        object: "payment_intent",
        latest_charge: {
          id: `ch_${payment}`,
          object: "charge",
          amount: 32307,
          amount_refunded: payment === "personal" ? refunded : 0,
          disputed: payment === "personal" && disputes.length > 0,
        },
      };
    }
    if (path === "/v1/disputes") {
      const data = disputes.map((status, index) => ({
        id: `dp_${index}`,
        object: "dispute",
        status,
      }));
      return { object: "list", has_more: false, data };
    }
    if (method === "POST" && path === "/v1/checkout/sessions") {
      await onSession();
      const code = request.body["discounts[0][promotion_code]"];
      if (code && code === refusedPromotion) {
        return stripeError({ code: "promotion_code_inactive" });
      }
    }
    return undefined;
  });
}

function getCreatedSession(requests: StripeRequest[]) {
  return requests.find(
    ({ method, path }) => method === "POST" && path === "/v1/checkout/sessions",
  )?.body;
}

test("a personal license lowers the price of a team, before a promotion", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  await database.insert(promotion).values({
    id: "sale",
    percentOff: 20,
    stripePromotionCodeId: "promo_sale",
  });
  const { stripe, requests } = createCreditAccount();

  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: {
      amount: 78900,
      credit: 26700,
      // 20% off the difference of $522.
      total: 41760,
      promotion: { percentOff: 20 },
    },
  });
  const body = getCreatedSession(requests);
  expect(body).toMatchObject({
    "line_items[0][price_data][product]": "prod_team",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": "52200",
    "line_items[0][price_data][tax_behavior]": "exclusive",
    "line_items[0][quantity]": "1",
    "discounts[0][promotion_code]": "promo_sale",
    "metadata[credit_purchase_id]": "personal",
    "metadata[credit_amount]": "26700",
    "payment_intent_data[metadata][credit_purchase_id]": "personal",
  });
  expect(body).not.toHaveProperty("line_items[0][price]");
});

test("only what is left of the personal payment counts", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  // A third of the $323.07 with tax, so two thirds of the $267 are left. A
  // dispute takes nothing while it is open or after the seller won it.
  const { stripe } = createCreditAccount([], {
    refunded: 10769,
    disputes: ["under_review", "won"],
  });
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: { amount: 78900, credit: 17800, total: 61100 },
  });
});

test("the personal license with the most left counts toward a team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  // Staff linked a cheaper one to the account.
  await addPersonalPurchase(database, {
    id: "linked",
    stripePaymentId: "pi_linked",
    amount: 20000,
  });
  const expectCredit = async (refunded: number, id: string, credit: number) => {
    const { stripe, requests } = createCreditAccount([], { refunded });
    expect(await start(database, stripe, { license: "team" })).toMatchObject({
      ok: true,
      offer: { credit },
    });
    expect(getCreatedSession(requests)).toMatchObject({
      "metadata[credit_purchase_id]": id,
    });
  };
  await expectCredit(0, "personal", 26700);
  // Two thirds of the first one are left, which is less than the second.
  await expectCredit(10769, "linked", 20000);
  // Nothing is left of the first one, whose status waits for Stripe.
  await expectCredit(32307, "linked", 20000);
});

/** A promotion that anyone can use for a team. */
async function addTeamPromotion(database: Database, percentOff: number) {
  await database.insert(promotion).values({
    id: "sale",
    percentOff,
    license: "team",
    stripePromotionCodeId: percentOff === 100 ? "promo_free" : "promo_sale",
  });
}

test("a promotion that makes a team free keeps the personal license", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  await addTeamPromotion(database, 100);
  // The free team does not need the personal payment.
  const { stripe, requests } = createCreditAccount([], { failing: true });

  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: {
      amount: 78900,
      credit: 0,
      total: 0,
      promotion: { percentOff: 100 },
    },
  });
  const body = getCreatedSession(requests);
  expect(body).toMatchObject({
    "line_items[0][price]": "price_team",
    "discounts[0][promotion_code]": "promo_free",
    "metadata[promotion_id]": "sale",
  });
  expect(body).not.toHaveProperty("metadata[credit_purchase_id]");
});

test("a personal license counts when Stripe refuses a promotion that makes a team free", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  await addTeamPromotion(database, 100);
  const sessions: FakeSession[] = [];
  const { stripe } = createCreditAccount(sessions, {
    refusedPromotion: "promo_free",
  });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: { credit: 26700, total: 52200, promotion: null },
  });
  expect(sessions).toMatchObject([{ credit: "personal", status: "open" }]);

  // The buyer must not pay the price without the credit.
  const failing = createCreditAccount(sessions, {
    refusedPromotion: "promo_free",
    failing: true,
  });
  const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await start(database, failing.stripe, { license: "team" })).toEqual({
    ok: false,
    error: "stripe",
  });
  expect(sessions).toHaveLength(1);
  errorLog.mockRestore();
  log.mockRestore();
});

test("a personal license that makes a team free keeps the promotion", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database, { amount: 90000 });
  await addTeamPromotion(database, 20);
  const { stripe, requests } = createCreditAccount();

  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: { credit: 78900, total: 0, promotion: null },
  });
  const body = getCreatedSession(requests);
  expect(body).toMatchObject({ "metadata[credit_purchase_id]": "personal" });
  // The payment counts a use of the promotion in the metadata.
  expect(body).not.toHaveProperty("metadata[promotion_id]");
  expect(body).not.toHaveProperty("discounts[0][promotion_code]");
});

test("a personal license that cost more than the team makes it free", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database, { amount: 90000 });
  const { stripe, requests } = createCreditAccount();
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: { amount: 78900, credit: 78900, total: 0 },
  });
  expect(getCreatedSession(requests)).toMatchObject({
    "line_items[0][price_data][unit_amount]": "0",
  });
});

test.each<
  [string, Partial<typeof purchase.$inferInsert>, CreditAccountParams?]
>([
  [
    "that staff gave",
    {
      stripeAccount: null,
      stripePaymentId: null,
      grantReason: "A gift",
      amount: null,
      currency: null,
    },
  ],
  ["that was free", { amount: 0 }],
  ["in another currency", { currency: "eur" }],
  ["of the legacy account", { stripeAccount: "legacy" }],
  ["that ended", { status: "refunded" }],
  ["of another person", { userId: null }],
  // The purchase stays active until Stripe sends the money.
  ["whose full refund waits", {}, { refunded: 32307 }],
  // The purchase stays active until the event of Stripe arrives.
  ["whose dispute was lost", {}, { disputes: ["won", "lost"] }],
])("a personal license %s does not lower the price", async (...params) => {
  const [, fields, account] = params;
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database, fields);
  const { stripe, requests } = createCreditAccount([], account);

  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: { amount: 78900, credit: 0, total: 78900 },
  });
  const body = getCreatedSession(requests);
  expect(body).toMatchObject({ "line_items[0][price]": "price_team" });
  expect(body).not.toHaveProperty("metadata[credit_purchase_id]");
});

test("a checkout does not start when Stripe cannot read the personal payment", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  const { stripe, requests } = createCreditAccount([], { failing: true });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await start(database, stripe, { license: "team" })).toEqual({
    ok: false,
    error: "stripe",
  });
  // The buyer must not pay the price without the credit.
  expect(getCreatedSession(requests)).toBe(undefined);
  expect(log.mock.calls).toEqual([
    ["Stripe refused the customer or the credit: rate_limit"],
  ]);
  log.mockRestore();
});

test("one session at a time counts a personal license toward a team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  const old = { license: "team", status: "open", created: NOW - 60 } as const;
  const sessions: FakeSession[] = [
    { ...old, id: "cs_old", credit: "personal" },
    // A buyer can pay these too, because they do not count this license.
    { ...old, id: "cs_team" },
    { ...old, id: "cs_other", credit: "other" },
  ];
  const { stripe } = createCreditAccount(sessions);
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
  });
  expect(sessions.map(({ id, status }) => [id, status])).toEqual([
    ["cs_old", "expired"],
    ["cs_team", "open"],
    ["cs_other", "open"],
    ["cs_4", "open"],
  ]);
});

test("a team payment on its way keeps the personal license that it counts", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await addPersonalPurchase(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  const sessions: FakeSession[] = [
    {
      id: "cs_transfer",
      license: "team",
      credit: "personal",
      status: "complete",
      created: NOW - 60,
      paymentIntent: "processing",
    },
  ];
  const { stripe } = createCreditAccount(sessions);
  expect(await start(database, stripe, { license: "team" })).toEqual({
    ok: false,
    error: "processing",
  });
  expect(sessions[1]).toMatchObject({ id: "cs_2", status: "expired" });
});

test("a personal license that counts toward an active team does not count twice", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  // Staff moved the license away while the refund of the team failed, and then
  // back to Ada, so the license is active.
  await addPersonalPurchase(database);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    license: "team",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_order",
  });
  await database.insert(team).values({
    name: "Ada's team",
    purchaseId: "order",
    creditPurchaseId: "personal",
  });
  const { stripe } = createCreditAccount();
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
    offer: { credit: 0, total: 78900 },
  });
});

test.each<[string, Partial<typeof purchase.$inferInsert>]>([
  // Another page of the buyer pays for a team that counts it.
  ["ends", { status: "upgraded" }],
  ["leaves the account", { userId: null }],
])(
  "a personal license that %s while a checkout starts stops it",
  async (_, change) => {
    using client = new DatabaseSync(":memory:");
    const database = createDatabase(client);
    await addPrices(database);
    await addPersonalPurchase(database);
    const sessions: FakeSession[] = [];
    const { stripe } = createCreditAccount(sessions, {
      onSession: async () => {
        await database.update(purchase).set(change);
      },
    });
    expect(await start(database, stripe, { license: "team" })).toEqual({
      ok: false,
      error: "replaced",
    });
    expect(sessions).toMatchObject([{ id: "cs_1", status: "expired" }]);
    // The next try starts with the price.
    expect(await start(database, stripe, { license: "team" })).toMatchObject({
      ok: true,
      offer: { credit: 0, total: 78900 },
    });
  },
);

test("a second page of a personal checkout expires the first one", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  const sessions: FakeSession[] = [
    // The first page, a minute before.
    { id: "cs_old", license: "personal", status: "open", created: NOW - 60 },
    { id: "cs_team", license: "team", status: "open", created: NOW - 60 },
  ];
  const { stripe } = createCheckoutAccount(sessions);

  expect(await start(database, stripe)).toMatchObject({ ok: true });
  expect(sessions.map(({ id, status }) => [id, status])).toEqual([
    ["cs_old", "expired"],
    ["cs_team", "open"],
    ["cs_3", "open"],
  ]);
});

test("two personal checkouts that start together keep one session", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  // Another page made a session in the same second, and its id comes after.
  const sessions: FakeSession[] = [
    { id: "cs_z", license: "personal", status: "open", created: NOW },
  ];
  const { stripe } = createCheckoutAccount(sessions);

  expect(await start(database, stripe)).toEqual({
    ok: false,
    error: "replaced",
  });
  expect(sessions.map(({ id, status }) => [id, status])).toEqual([
    ["cs_z", "open"],
    ["cs_2", "expired"],
  ]);
});

test("a personal payment that waits for its money stops a second one", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  // Stripe waits for the buyer to send a bank transfer.
  const transfer: FakeSession = {
    id: "cs_transfer",
    license: "personal",
    status: "complete",
    created: NOW - 60,
    paymentIntent: "requires_action",
  };
  const { stripe } = createCheckoutAccount([transfer]);

  expect(await start(database, stripe)).toEqual({
    ok: false,
    error: "processing",
  });
  // A team can still start.
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
  });
  // The money is on its way, as a debit is for days.
  transfer.paymentIntent = "processing";
  expect(await start(database, stripe)).toEqual({
    ok: false,
    error: "processing",
  });
  // The transfer failed, so the buyer can pay again.
  transfer.paymentIntent = "requires_payment_method";
  expect(await start(database, stripe)).toMatchObject({ ok: true });
});

test("a paid personal session stops a second one until a refund ends it", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  // The buyer paid, and neither the return page nor the webhook gave the
  // license yet.
  const { stripe } = createCheckoutAccount([
    {
      id: "cs_paid",
      license: "personal",
      status: "complete",
      created: NOW - 60,
      paymentStatus: "paid",
      paymentIntent: "succeeded",
    },
  ]);

  expect(await start(database, stripe)).toEqual({
    ok: false,
    error: "processing",
  });
  await database.insert(purchase).values({
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_cs_paid",
    status: "refunded",
  });
  expect(await start(database, stripe)).toMatchObject({ ok: true });
});

test("a personal session that the buyer pays on another page stops this one", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  const sessions: FakeSession[] = [
    { id: "cs_old", license: "personal", status: "open", created: NOW - 60 },
  ];
  const { stripe } = createCheckoutAccount(sessions, (request) => {
    if (request.path !== "/v1/checkout/sessions/cs_old/expire") return;
    // The payment of the first page ends as this page starts.
    const [old] = sessions;
    if (old) {
      old.status = "complete";
    }
    return stripeError({ code: "checkout_session_already_completed" });
  });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(await start(database, stripe)).toEqual({
    ok: false,
    error: "replaced",
  });
  // No session of this page can take a second payment.
  expect(sessions.map(({ id, status }) => [id, status])).toEqual([
    ["cs_old", "complete"],
    ["cs_2", "expired"],
  ]);
  expect(log.mock.calls).toEqual([
    [
      "Stripe did not expire the session cs_old: checkout_session_already_completed",
    ],
  ]);
  log.mockRestore();
});

test.each([
  ["before its purchase is saved", "processing", false],
  ["after its purchase is saved", "owned", true],
] as const)(
  "a personal session that completes while another starts stops it, %s",
  async (_, error, saved) => {
    using client = new DatabaseSync(":memory:");
    const database = createDatabase(client);
    await addPrices(database);
    await database
      .insert(customer)
      .values({ userId: "ada", stripeCustomerId: "cus_ada" });
    const first: FakeSession = {
      id: "cs_first",
      license: "personal",
      status: "open",
      created: NOW - 60,
    };
    const sessions = [first];
    const { stripe } = createCheckoutAccount(sessions, async (request) => {
      if (request.method !== "POST") return;
      if (request.path !== "/v1/checkout/sessions") return;
      // The buyer pays on the first page while this one starts, so the list of
      // open sessions does not have it anymore.
      first.status = "complete";
      first.paymentStatus = "paid";
      first.paymentIntent = "succeeded";
      if (saved) {
        await database.insert(purchase).values({
          userId: "ada",
          stripeAccount: "fz-llc",
          stripePaymentId: "pi_cs_first",
        });
      }
    });

    expect(await start(database, stripe)).toEqual({ ok: false, error });
    expect(sessions.map(({ id, status }) => [id, status])).toEqual([
      ["cs_first", "complete"],
      ["cs_2", "expired"],
    ]);
  },
);

test("a personal session whose checks Stripe refuses expires", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  const sessions: FakeSession[] = [];
  const { stripe } = createCheckoutAccount(sessions, (request) => {
    if (request.method !== "GET") return;
    if (request.path !== "/v1/checkout/sessions") return;
    return stripeError({ code: "rate_limit" });
  });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  expect(await start(database, stripe)).toEqual({ ok: false, error: "stripe" });
  // The page never shows it, so it must not stay open either.
  expect(sessions.map(({ id, status }) => [id, status])).toEqual([
    ["cs_1", "expired"],
  ]);
  expect(log.mock.calls).toEqual([
    ["Stripe could not list the sessions of a checkout: rate_limit"],
  ]);
  log.mockRestore();
});

test("a session that another checkout expired first counts as expired", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  const sessions: FakeSession[] = [
    { id: "cs_old", license: "personal", status: "open", created: NOW - 60 },
  ];
  const { stripe } = createCheckoutAccount(sessions, (request) => {
    if (request.path !== "/v1/checkout/sessions/cs_old/expire") return;
    const [old] = sessions;
    if (old) {
      old.status = "expired";
    }
    return stripeError({ code: "checkout_session_expired" });
  });

  expect(await start(database, stripe)).toMatchObject({ ok: true });
  expect(sessions.map(({ id, status }) => [id, status])).toEqual([
    ["cs_old", "expired"],
    ["cs_2", "open"],
  ]);
});

test.each([
  ["that staff deleted", { id: "cus_gone", object: "customer", deleted: true }],
  // Deleting all the data of a test account leaves no trace of the customer.
  [
    "that a reset of test data removed",
    stripeError({ code: "resource_missing" }),
  ],
])("a customer %s gets a new one", async (_, answer) => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_gone" });
  const { stripe, requests } = createCheckoutAccount([], (request) =>
    request.path === "/v1/customers/cus_gone" ? answer : undefined,
  );

  expect(await start(database, stripe)).toMatchObject({ ok: true });
  expect(await getCustomerId(database, "ada")).toBe("cus_new");
  expect(
    requests.find(
      (request) =>
        request.method === "POST" && request.path === "/v1/checkout/sessions",
    )?.body,
  ).toMatchObject({ customer: "cus_new" });
});

test("two first checkouts at the same time use one customer", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  const { stripe, requests } = createCheckoutAccount([], async (request) => {
    if (request.path !== "/v1/customers") return;
    // Another checkout saves its customer while Stripe creates this one.
    await database
      .insert(customer)
      .values({ userId: "ada", stripeCustomerId: "cus_first" });
  });

  expect(await start(database, stripe)).toMatchObject({ ok: true });
  expect(await getCustomerId(database, "ada")).toBe("cus_first");
  expect(
    requests.find(
      (request) =>
        request.method === "POST" && request.path === "/v1/checkout/sessions",
    )?.body,
  ).toMatchObject({ customer: "cus_first" });
});

test("a customer that Stripe fails to create can be created again", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  // Stripe answers a key again with its first answer for a day, also when that
  // was an error.
  const answers = new Map<string, () => unknown>();
  let failing = true;
  const { stripe } = createCheckoutAccount([], (request) => {
    if (request.path !== "/v1/customers") return;
    const answer = failing
      ? () => Response.json({ error: { type: "api_error" } }, { status: 500 })
      : () => ({ id: "cus_new", object: "customer" });
    const key = request.idempotencyKey;
    if (!key) return answer();
    const first = answers.get(key) ?? answer;
    answers.set(key, first);
    return first();
  });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  expect(await start(database, stripe)).toEqual({ ok: false, error: "stripe" });
  failing = false;
  expect(await start(database, stripe)).toMatchObject({ ok: true });
  expect(await getCustomerId(database, "ada")).toBe("cus_new");
  log.mockRestore();
});

test("a buyer who did not pay goes back to the same license and code", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database.insert(promotion).values({
    id: "friends",
    percentOff: 20,
    code: "FRIENDS",
    license: "team",
    stripePromotionCodeId: "promo_friends",
  });
  const sessions: FakeSession[] = [];
  const { stripe } = createCheckoutAccount(sessions);
  const getPath = async (params: Parameters<typeof start>[2]) => {
    expect(await start(database, stripe, params)).toMatchObject({ ok: true });
    const id = sessions.at(-1)?.id ?? "";
    return getRetryPath(await stripe.checkout.sessions.retrieve(id));
  };

  expect(await getPath({ license: "team", code: "friends" })).toBe(
    "/plus/checkout/team/payment/?code=friends",
  );
  // This license cannot use the code, but the buyer can still choose a team.
  expect(await getPath({ license: "personal", code: "friends" })).toBe(
    "/plus/checkout/personal/payment/?code=friends",
  );
  expect(await getPath({ license: "personal" })).toBe(
    "/plus/checkout/personal/payment/",
  );
  // Stripe refuses a longer value in the metadata.
  const path = await getPath({ license: "personal", code: "a".repeat(501) });
  expect(new URLSearchParams(path.split("?")[1]).get("code")).toHaveLength(500);
});

test("a checkout with no price yet pays nothing", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database.insert(user).values({ ...ada, name: "" });
  const { stripe, requests } = createCheckoutAccount();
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
  const { stripe } = createCheckoutAccount([], (request) =>
    request.method === "POST" && request.path === "/v1/checkout/sessions"
      ? stripeError({ param: "line_items" })
      : undefined,
  );
  expect(await start(database, stripe)).toEqual({ ok: false, error: "stripe" });
  expect(log.mock.calls).toEqual([
    ["Stripe refused a Checkout Session: line_items"],
  ]);
  log.mockRestore();
});

test("the page shows the price that a buyer pays, before the checkout", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(user)
    .values({ id: "bob", name: "", email: "bob@example.com" });
  const get = async (userId: string | null) => {
    const params = { userId, country: null, code: null };
    const offers = await getPageOffers(database, params);
    return offers.map(({ license, credit, total }) => [license, credit, total]);
  };
  const full = [
    ["personal", 0, 26700],
    ["team", 0, 78900],
  ];
  expect(await get(null)).toEqual(full);
  await addPersonalPurchase(database);
  expect(await get("ada")).toEqual([
    ["personal", 0, 26700],
    ["team", 26700, 52200],
  ]);
  expect(await get("bob")).toEqual(full);
  expect(await get(null)).toEqual(full);

  // As the checkout: the promotion comes after the credit.
  await database.insert(promotion).values({
    id: "sale",
    percentOff: 20,
    license: "team",
    stripePromotionCodeId: "promo_sale",
  });
  expect(await get("ada")).toEqual([
    ["personal", 0, 26700],
    ["team", 26700, 41760],
  ]);
  // A free team leaves the personal license as it is.
  await database.update(promotion).set({ percentOff: 100 });
  expect(await get("ada")).toEqual([
    ["personal", 0, 26700],
    ["team", 0, 0],
  ]);
});

test("a visit settles the payments that waited for a bank", async () => {
  using client = new DatabaseSync(":memory:");
  const statuses: Record<string, string> = {
    cs_waits: "processing",
    cs_paid: "succeeded",
    cs_failed: "requires_payment_method",
    cs_canceled: "canceled",
    // The money is there, and the session does not say so yet.
    cs_late: "succeeded",
  };
  const database = createDatabase(client);
  await addPrices(database);
  await database.insert(pendingCheckout).values(
    [...Object.keys(statuses), "cs_lost"].map((sessionId) => ({
      sessionId,
      userId: "ada",
      license: "personal" as const,
    })),
  );
  const { stripe, requests } = createFakeStripe(({ path }) => {
    const id = path.split("/").at(-1);
    if (id === "cs_lost") return stripeError({ code: "resource_missing" });
    const paid = id === "cs_paid";
    if (path.startsWith("/v1/payment_intents/")) {
      return { id, object: "payment_intent", latest_charge: null };
    }
    return {
      id,
      object: "checkout.session",
      status: "complete",
      payment_status: paid ? "paid" : "unpaid",
      payment_intent: {
        id: `pi_${id}`,
        object: "payment_intent",
        status: statuses[`${id}`],
      },
      currency: "usd",
      amount_subtotal: 26700,
      metadata: { user_id: "ada", license: "personal" },
    };
  });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const sendRefusal = vi.fn(async () => {});
  const settle = (userId: string) =>
    settlePendingCheckouts({
      database,
      stripe,
      userId,
      sendRefusal,
      waitUntil: () => {},
    });
  // Most people have none, and then this does not wait for Stripe.
  await settle("bob");
  expect(requests).toEqual([]);

  await settle("ada");
  const rows = await database
    .select({ id: pendingCheckout.sessionId })
    .from(pendingCheckout);
  // Nobody knows about the lost one yet, so the next visit asks again.
  expect(rows.map(({ id }) => id).sort()).toEqual([
    "cs_late",
    "cs_lost",
    "cs_waits",
  ]);
  expect(await database.select().from(purchase)).toEqual([
    expect.objectContaining({ userId: "ada", stripePaymentId: "pi_cs_paid" }),
  ]);
  const refused = ["cs_failed", "cs_canceled"].map((id) => [
    {
      email: "ada@example.com",
      license: "personal",
      session: expect.objectContaining({ id }),
    },
  ]);
  expect(sendRefusal.mock.calls).toHaveLength(2);
  expect(sendRefusal.mock.calls).toEqual(expect.arrayContaining(refused));
  log.mockRestore();
});

test("a payment that failed leaves the account once", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  const save = () =>
    database
      .insert(pendingCheckout)
      .values({ sessionId: "cs_1", userId: "ada", license: "personal" });
  let paymentStatus = "requires_payment_method";
  let onRequest = async () => {};
  const { stripe } = createFakeStripe(async () => {
    await onRequest();
    return {
      id: "cs_1",
      object: "checkout.session",
      status: "complete",
      payment_status: "unpaid",
      payment_intent: {
        id: "pi_1",
        object: "payment_intent",
        status: paymentStatus,
      },
      currency: "usd",
      amount_subtotal: 26700,
      metadata: { user_id: "ada", license: "personal" },
    };
  });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const sendRefusal = vi.fn(async () => {});
  const settle = () =>
    settlePendingCheckouts({
      database,
      stripe,
      userId: "ada",
      sendRefusal,
      waitUntil: () => {},
    });

  // An address that refuses every email does not keep the payment.
  await save();
  sendRefusal.mockRejectedValueOnce(new Error("suppressed"));
  await settle();
  expect(await database.$count(pendingCheckout)).toBe(0);
  expect(log).toHaveBeenCalledOnce();

  // The webhook is faster, and has sent the email and forgotten the payment.
  sendRefusal.mockClear();
  onRequest = async () => {
    await database.delete(pendingCheckout);
  };
  for (const status of ["requires_payment_method", "processing"]) {
    paymentStatus = status;
    await save();
    await settle();
    expect(await database.$count(pendingCheckout)).toBe(0);
  }
  expect(sendRefusal).not.toHaveBeenCalled();
  log.mockRestore();
});

test("a visit waits only a moment for all answers of Stripe", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrices(database);
  await database
    .insert(pendingCheckout)
    .values({ sessionId: "cs_1", userId: "ada", license: "personal" });
  const answer = Promise.withResolvers<void>();
  const asked = Promise.withResolvers<void>();
  const { stripe } = createFakeStripe(async ({ path }) => {
    if (path === "/v1/payment_intents/pi_1") {
      asked.resolve();
      await answer.promise;
      return { id: "pi_1", object: "payment_intent", latest_charge: null };
    }
    return {
      id: "cs_1",
      object: "checkout.session",
      status: "complete",
      payment_status: "paid",
      payment_intent: "pi_1",
      currency: "usd",
      amount_subtotal: 26700,
      metadata: { user_id: "ada", license: "personal" },
    };
  });
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    const rest: Promise<unknown>[] = [];
    let settled = false;
    const visit = settlePendingCheckouts({
      database,
      stripe,
      userId: "ada",
      sendRefusal: async () => {},
      waitUntil: (promise) => void rest.push(promise),
    }).then(() => {
      settled = true;
    });
    // The first answer comes at once, and the second one does not.
    await asked.promise;
    await vi.advanceTimersByTimeAsync(4900);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(settled).toBe(true);
    // The rest goes on after the page.
    answer.resolve();
    await Promise.all([visit, ...rest]);
    expect(rest).toHaveLength(1);
    expect(await database.$count(purchase)).toBe(1);
    expect(await database.$count(pendingCheckout)).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
