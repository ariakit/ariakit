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
import { eq } from "drizzle-orm";
import { expect, test, vi } from "vitest";
import { user } from "./auth-schema.ts";
import {
  getCustomerId,
  getPlusAccount,
  getRetryPath,
  startCheckout,
} from "./checkout.ts";
import { createDatabase } from "./database.test-helper.ts";
import {
  customer,
  price,
  promotion,
  purchase,
  seat,
  team,
} from "./db-schema.ts";
import type { StripeRequest } from "./stripe.test-helper.ts";
import { createFakeStripe, stripeError } from "./stripe.test-helper.ts";

type Database = ReturnType<typeof createDatabase>;

const ada = { id: "ada", email: "ada@example.com" };

function person(id: string) {
  return { id, email: `${id}@example.com`, emailVerified: true };
}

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
  const team = request.body["line_items[0][price]"] === "price_team";
  const subtotal = team ? 78900 : 26700;
  return {
    id: "cs_1",
    object: "checkout.session",
    client_secret: "cs_1_secret",
    currency: "usd",
    amount_subtotal: subtotal,
    // The promotions of these tests take 20% off.
    total_details: { amount_discount: discounted ? subtotal * 0.2 : 0 },
  };
}

interface FakeSession {
  id: string;
  license: string;
  /** The code in the link of the buyer. */
  code?: string;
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
          metadata: { license: session.license },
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
      const code = request.body["metadata[code]"];
      sessions.push({ id, license, code, status: "open", created: NOW });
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
    clientSecret: "cs_1_secret",
    offer: {
      license: "personal",
      currency: "usd",
      amount: 26700,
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
    offer: { amount: 78900, total: 63120, promotion: { percentOff: 20 } },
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
  const { stripe, requests } = createCheckoutAccount();

  expect(await start(database, stripe)).toEqual({ ok: false, error: "owned" });
  expect(requests).toEqual([]);
  expect(await start(database, stripe, { license: "team" })).toMatchObject({
    ok: true,
  });
});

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
  expect(log).toHaveBeenCalledWith(
    "Stripe did not expire a session",
    "cs_old",
    expect.anything(),
  );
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
  expect(log).toHaveBeenCalledWith(
    "Stripe could not list the sessions of a checkout",
    expect.anything(),
  );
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
    "/plus/checkout/?license=team&code=friends",
  );
  // This license cannot use the code, but the buyer can still choose a team.
  expect(await getPath({ license: "personal", code: "friends" })).toBe(
    "/plus/checkout/?license=personal&code=friends",
  );
  expect(await getPath({ license: "personal" })).toBe(
    "/plus/checkout/?license=personal",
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
  expect(await getPlusAccount(database, person("ada"))).toEqual({
    personal: false,
    teams: [],
    invitations: [],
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
  // The customer of Ada paid for the team, so its billing page has an invoice.
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  expect(await getPlusAccount(database, person("ada"))).toEqual({
    personal: true,
    teams: [{ id: "a", name: "Ada's team", owner: true, seat: false }],
    invitations: [],
    billing: true,
  });
  expect(await getPlusAccount(database, person("bob"))).toEqual({
    personal: false,
    teams: [{ id: "a", name: "Ada's team", owner: false, seat: true }],
    invitations: [],
    billing: false,
  });
  // Staff link the purchase of Ada to Bob. Bob gets the team, and the billing
  // page of Ada stays with Ada.
  await database
    .update(purchase)
    .set({ userId: "bob" })
    .where(eq(purchase.id, "active"));
  await database.update(team).set({ ownerId: "bob" }).where(eq(team.id, "a"));
  expect(await getPlusAccount(database, person("bob"))).toMatchObject({
    billing: false,
  });
  expect(await getPlusAccount(database, person("ada"))).toMatchObject({
    billing: true,
  });
});

test("an account opens no billing page before a payment", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database.insert(user).values({ ...ada, name: "" });
  // A checkout made the customer, and the buyer left.
  await database
    .insert(customer)
    .values({ userId: "ada", stripeCustomerId: "cus_ada" });
  expect(await getPlusAccount(database, person("ada"))).toMatchObject({
    billing: false,
  });
});
