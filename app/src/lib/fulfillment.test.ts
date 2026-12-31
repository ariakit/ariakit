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
import { createDatabase } from "./database.test-helper.ts";
import {
  pendingCheckout,
  promotion,
  purchase,
  seat,
  team,
} from "./db-schema.ts";
import {
  endDisputedPurchase,
  fulfillAndSettle,
  fulfillCheckout,
  getPaidAmount,
  hidePendingCheckout,
  refusePendingCheckout,
  settleRefunds,
} from "./fulfillment.ts";
import { hasPlus } from "./plus.ts";
import { createFakeStripe } from "./stripe.test-helper.ts";

type Database = ReturnType<typeof createDatabase>;

async function addPeople(database: Database) {
  await database.insert(user).values([
    { id: "ada", name: "", email: "ada@example.com" },
    { id: "bob", name: "", email: "bob@example.com" },
  ]);
}

/**
 * A Checkout Session as Stripe sends it, read through the real SDK, so its
 * fields have the types of the SDK.
 */
async function getSession(fields: Record<string, unknown> = {}) {
  const { stripe } = createFakeStripe(() => ({
    id: "cs_1",
    object: "checkout.session",
    status: "complete",
    payment_status: "paid",
    payment_intent: "pi_1",
    customer: "cus_1",
    customer_details: { email: "ada@example.com" },
    currency: "usd",
    amount_subtotal: 26700,
    amount_total: 26700,
    total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: 0 },
    metadata: { user_id: "ada", license: "personal" },
    ...fields,
  }));
  return stripe.checkout.sessions.retrieve("cs_1");
}

test("a paid session gives a personal license once", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const session = await getSession();

  const first = await fulfillCheckout(database, session);
  const second = await fulfillCheckout(database, session);

  expect(first).toEqual({
    status: "fulfilled",
    purchaseId: expect.any(String),
    license: "personal",
  });
  expect(second).toEqual(first);
  expect(await database.select().from(purchase)).toEqual([
    expect.objectContaining({
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_1",
      stripeCustomerId: "cus_1",
      license: "personal",
      amount: 26700,
      currency: "usd",
      status: "active",
    }),
  ]);
  expect(await hasPlus(database, "ada")).toBe(true);
});

test("a session that is not paid or not ours gives nothing", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const cases = [
    [{ payment_status: "unpaid" }, "processing"],
    [{ status: "open", payment_status: "unpaid" }, "open"],
    [{ status: "expired", payment_status: "unpaid" }, "open"],
    // A payment link has no metadata.
    [{ metadata: {} }, "ignored"],
    [{ metadata: { user_id: "ada", license: "company" } }, "ignored"],
  ] as const;
  for (const [fields, status] of cases) {
    const session = await getSession(fields);
    expect(await fulfillCheckout(database, session)).toEqual({ status });
  }
  expect(await database.select().from(purchase)).toEqual([]);
});

test("a payment that waits for a bank shows until it ends", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const { stripe } = createFakeStripe(() => ({
    id: "pi_1",
    object: "payment_intent",
    latest_charge: null,
  }));
  const settle = async (fields: Record<string, unknown>) => {
    const session = await getSession(fields);
    return fulfillAndSettle({ database, stripe, session });
  };
  const getRows = () => database.select().from(pendingCheckout);

  // The return page and the webhook both come here.
  await settle({ payment_status: "unpaid" });
  await settle({ payment_status: "unpaid" });
  expect(await getRows()).toEqual([
    {
      sessionId: "cs_1",
      userId: "ada",
      license: "personal",
      status: "waiting",
      createdAt: expect.any(Date),
    },
  ]);
  await settle({ payment_status: "paid" });
  expect(await getRows()).toEqual([]);
  // An event with the state before the payment can come late.
  await settle({ payment_status: "unpaid" });
  expect(await getRows()).toEqual([]);

  // The buyer deleted the account before the payment ended.
  const metadata = { user_id: "gone", license: "personal" };
  await settle({ payment_status: "unpaid", metadata });
  expect(await getRows()).toEqual([]);
});

test("a buyer hears once that a payment failed", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const { stripe } = createFakeStripe(() => ({}));
  const sendRefusal = vi.fn(async () => {});
  const unpaid = { payment_status: "unpaid" };
  const save = async () => {
    const session = await getSession(unpaid);
    await fulfillAndSettle({ database, stripe, session });
  };
  const refuse = async (fields = {}) => {
    const session = await getSession({ ...unpaid, ...fields });
    await refusePendingCheckout({ database, session, sendRefusal });
  };
  const hide = () => hidePendingCheckout(database, "cs_1");
  const email = {
    email: "ada@example.com",
    license: "personal",
    session: expect.objectContaining({ id: "cs_1" }),
  };

  // Stripe can send its events in any order, and more than once. A visit of the
  // buyer can also come first.
  const orders = [
    [save, refuse, refuse],
    [refuse, save],
    [refuse, save, refuse],
    [save, hide, refuse, hide, refuse],
    [save, refuse, hide, save, refuse],
  ];
  for (const steps of orders) {
    await database.delete(pendingCheckout);
    sendRefusal.mockClear();
    for (const step of steps) {
      await step();
    }
    expect(sendRefusal.mock.calls).toEqual([[email]]);
    expect(await database.select().from(pendingCheckout)).toEqual([
      expect.objectContaining({ sessionId: "cs_1", status: "notified" }),
    ]);
  }

  // After an error of the email, Stripe sends the event again.
  await database.delete(pendingCheckout);
  sendRefusal.mockClear();
  sendRefusal.mockRejectedValueOnce(new Error("no email"));
  await expect(refuse()).rejects.toThrow("no email");
  await refuse();
  expect(sendRefusal).toHaveBeenCalledTimes(2);

  // A deleted account and a session that is not ours get no email.
  sendRefusal.mockClear();
  await refuse({ id: "cs_2", metadata: { user_id: "gone", license: "team" } });
  await refuse({ id: "cs_3", metadata: {} });
  expect(sendRefusal).not.toHaveBeenCalled();
});

test("each team of an owner starts with another name", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  for (const [index, userId] of ["ada", "ada", "bob", "ada"].entries()) {
    const session = await getSession({
      id: `cs_${index}`,
      payment_intent: `pi_${index}`,
      metadata: { user_id: userId, license: "team" },
    });
    await fulfillCheckout(database, session);
  }
  const teams = await database
    .select({ owner: team.ownerId, name: team.name })
    .from(team);
  expect(teams).toEqual([
    { owner: "ada", name: "ada's team" },
    { owner: "ada", name: "ada's team 2" },
    { owner: "bob", name: "ada's team" },
    { owner: "ada", name: "ada's team 3" },
  ]);
});

test("two teams at the same time start with different names", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const buy = async (index: number) => {
    const session = await getSession({
      id: `cs_${index}`,
      payment_intent: `pi_${index}`,
      metadata: { user_id: "ada", license: "team" },
    });
    return fulfillCheckout(database, session);
  };
  // One visit can settle several payments that waited for a bank.
  await Promise.all([buy(1), buy(2), buy(3)]);
  const teams = await database.select({ name: team.name }).from(team);
  expect(teams.map(({ name }) => name).sort()).toEqual([
    "ada's team",
    "ada's team 2",
    "ada's team 3",
  ]);
});

test("a free session uses its own id as the payment", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const session = await getSession({
    payment_intent: null,
    amount_total: 0,
    total_details: {
      amount_discount: 26700,
      amount_shipping: 0,
      amount_tax: 0,
    },
  });
  await fulfillCheckout(database, session);
  expect(await database.select().from(purchase)).toEqual([
    expect.objectContaining({ stripePaymentId: "cs_1", amount: 0 }),
  ]);
});

test("the paid amount is without tax and in the currency of the price", async () => {
  const plain = await getSession({
    amount_subtotal: 26700,
    amount_total: 26700,
    total_details: {
      amount_discount: 5340,
      amount_shipping: 0,
      amount_tax: 4485,
    },
  });
  expect(getPaidAmount(plain)).toEqual({ amount: 21360, currency: "usd" });

  // Stripe showed the dollar price in euros, with 20% off. The session keeps
  // the dollar amounts, as a test payment showed.
  const converted = await getSession({
    amount_subtotal: 26700,
    amount_total: 21360,
    total_details: {
      amount_discount: 5340,
      amount_shipping: 0,
      amount_tax: 0,
    },
    presentment_details: {
      presentment_amount: 20741,
      presentment_currency: "eur",
    },
  });
  expect(getPaidAmount(converted)).toEqual({ amount: 21360, currency: "usd" });
});

test("a promotion counts the purchase once", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database
    .insert(promotion)
    .values({ id: "sale", percentOff: 20, stripePromotionCodeId: "promo_1" });
  const session = await getSession({
    metadata: { user_id: "ada", license: "personal", promotion_id: "sale" },
  });
  // At the same time, so that both calls reach their batch.
  await Promise.all([
    fulfillCheckout(database, session),
    fulfillCheckout(database, session),
  ]);
  await fulfillCheckout(database, session);
  expect(await database.select().from(promotion)).toEqual([
    expect.objectContaining({ id: "sale", redemptions: 1 }),
  ]);
});

test("the return page and the webhook make one team at the same time", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const session = await getSession({
    metadata: { user_id: "ada", license: "team" },
  });

  const results = await Promise.all([
    fulfillCheckout(database, session),
    fulfillCheckout(database, session),
  ]);

  const [teamPurchase] = await database.select().from(purchase);
  expect(results).toEqual([
    { status: "fulfilled", purchaseId: teamPurchase?.id, license: "team" },
    { status: "fulfilled", purchaseId: teamPurchase?.id, license: "team" },
  ]);
  expect(await database.select().from(team)).toEqual([
    expect.objectContaining({
      name: "ada's team",
      ownerId: "ada",
      purchaseId: teamPurchase?.id,
      creditPurchaseId: null,
    }),
  ]);
  expect(await database.select().from(seat)).toEqual([
    expect.objectContaining({ userId: "ada" }),
  ]);
  expect(await hasPlus(database, "ada")).toBe(true);
  expect(await hasPlus(database, "bob")).toBe(false);
});

/** Ada has a personal license, whose payment counts toward a team. */
async function addPersonalPurchase(database: Database) {
  await addPeople(database);
  await database.insert(purchase).values({
    id: "personal",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_personal",
    amount: 26700,
    currency: "usd",
  });
}

/** A paid session for a team that counts the personal license of Ada. */
function getCreditSession(
  id: number,
  { userId = "ada", credit = "personal", amount = 26700 } = {},
) {
  return getSession({
    id: `cs_${id}`,
    payment_intent: `pi_${id}`,
    amount_subtotal: 78900 - amount,
    amount_total: 78900 - amount,
    metadata: {
      user_id: userId,
      license: "team",
      credit_purchase_id: credit,
      credit_amount: String(amount),
    },
  });
}

/** The status of each payment, with the payment that counts toward it. */
async function getPayments(database: Database) {
  const rows = await database
    .select({
      payment: purchase.stripePaymentId,
      status: purchase.status,
      credit: team.creditPurchaseId,
    })
    .from(purchase)
    .leftJoin(team, eq(team.purchaseId, purchase.id))
    .orderBy(purchase.stripePaymentId);
  return rows.map(({ payment, status, credit }) => [payment, status, credit]);
}

test("a team ends the personal license that counted toward it", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);
  const session = await getCreditSession(1);

  await Promise.all([
    fulfillCheckout(database, session),
    fulfillCheckout(database, session),
  ]);
  await fulfillCheckout(database, session);

  expect(await getPayments(database)).toEqual([
    ["pi_1", "active", "personal"],
    ["pi_personal", "upgraded", null],
  ]);
  // The buyer paid the difference for the team.
  expect(
    await database.select().from(purchase).where(eq(purchase.license, "team")),
  ).toEqual([expect.objectContaining({ amount: 52200, currency: "usd" })]);
  expect(await database.select().from(seat)).toEqual([
    expect.objectContaining({ userId: "ada" }),
  ]);
  expect(await hasPlus(database, "ada")).toBe(true);
});

/** Stripe refunds the payment of a team in full, or that refund fails. */
async function settleRefund(
  database: Database,
  paymentIntentId: string,
  status: "succeeded" | "failed",
) {
  const refunded = status === "succeeded";
  const { stripe } = createRefundAccount({ refunded, refunds: [status] });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  await settleRefunds({ database, stripe, paymentIntentId, chargeId: "ch_1" });
  log.mockRestore();
}

function movePersonalPurchase(database: Database, userId: string) {
  return database
    .update(purchase)
    .set({ userId })
    .where(eq(purchase.id, "personal"));
}

test("a personal license counts again after a full refund of its team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);

  await fulfillCheckout(database, await getCreditSession(1));
  await settleRefund(database, "pi_1", "succeeded");
  expect(await getPayments(database)).toEqual([
    ["pi_1", "refunded", "personal"],
    ["pi_personal", "active", null],
  ]);
  await fulfillCheckout(database, await getCreditSession(2));
  expect(await getPayments(database)).toEqual([
    ["pi_1", "refunded", "personal"],
    ["pi_2", "active", "personal"],
    ["pi_personal", "upgraded", null],
  ]);

  // The refund of the first team fails, so it counts the license too, which
  // stays when only the second team ends.
  await settleRefund(database, "pi_1", "failed");
  await settleRefund(database, "pi_2", "succeeded");
  expect(await getPayments(database)).toEqual([
    ["pi_1", "active", "personal"],
    ["pi_2", "refunded", "personal"],
    ["pi_personal", "upgraded", null],
  ]);
});

test.each<[string, string, (database: Database) => Promise<unknown>]>([
  ["of the same buyer counts again", "upgraded", async () => {}],
  [
    "that staff moved to another person stays active",
    "active",
    (database) => movePersonalPurchase(database, "bob"),
  ],
  [
    "of a deleted account counts again",
    "upgraded",
    (database) => database.delete(user).where(eq(user.id, "ada")),
  ],
  [
    // A refund or a lost dispute ended the new team before its checkout did.
    "that a new team counted for a moment counts again",
    "upgraded",
    async (database) => {
      await fulfillCheckout(database, await getCreditSession(2));
      await endDisputedPurchase(database, "pi_2");
    },
  ],
])(
  "after the refund of its team fails, a personal license %s",
  async (...params) => {
    const [, status, change] = params;
    using client = new DatabaseSync(":memory:");
    const database = createDatabase(client);
    await addPersonalPurchase(database);
    await fulfillCheckout(database, await getCreditSession(1));
    await settleRefund(database, "pi_1", "succeeded");
    await change(database);
    expect(await getStatus(database, "personal")).toBe("active");

    await settleRefund(database, "pi_1", "failed");
    expect(await getStatus(database, "personal")).toBe(status);
  },
);

test("a personal license that staff move after its refund does not count toward the old team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);
  await fulfillCheckout(database, await getCreditSession(1));
  await settleRefund(database, "pi_personal", "succeeded");
  await movePersonalPurchase(database, "bob");

  // Bob has the license again, and the team of Ada stays.
  await settleRefund(database, "pi_personal", "failed");
  expect(await getStatus(database, "personal")).toBe("active");
  expect(await hasPlus(database, "bob")).toBe(true);
  expect(await hasPlus(database, "ada")).toBe(true);

  // It counts toward a team of Bob, although the team of Ada has it too.
  await fulfillCheckout(database, await getCreditSession(2, { userId: "bob" }));
  expect(await getPayments(database)).toEqual([
    ["pi_1", "active", "personal"],
    ["pi_2", "active", "personal"],
    ["pi_personal", "upgraded", null],
  ]);
});

test("a late payment of the old owner does not change the team of the new one", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);
  // Ada starts a payment that takes days, and staff move the license to Bob,
  // who buys a team and gets a refund.
  const late = await getCreditSession(1);
  await movePersonalPurchase(database, "bob");
  await fulfillCheckout(database, await getCreditSession(2, { userId: "bob" }));
  await settleRefund(database, "pi_2", "succeeded");

  await fulfillCheckout(database, late);
  await settleRefund(database, "pi_2", "failed");
  expect(await getPayments(database)).toEqual([
    ["pi_1", "active", null],
    ["pi_2", "active", "personal"],
    ["pi_personal", "upgraded", null],
  ]);
});

test("a personal license counts toward one active team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);

  await fulfillCheckout(database, await getCreditSession(1));
  const second = await fulfillCheckout(database, await getCreditSession(2));

  // The buyer paid for both teams, so both start.
  expect(await getPayments(database)).toEqual([
    ["pi_1", "active", "personal"],
    ["pi_2", "active", null],
    ["pi_personal", "upgraded", null],
  ]);
  expect(second).toMatchObject({ status: "fulfilled", license: "team" });
});

test("a personal license that a refund ended before the payment stays ended", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);
  await database.update(purchase).set({ status: "refunded" });

  await fulfillCheckout(database, await getCreditSession(1));
  // The team keeps the link, because the license lowered its price.
  expect(await getPayments(database)).toEqual([
    ["pi_1", "active", "personal"],
    ["pi_personal", "refunded", null],
  ]);

  // An id that D1 does not have must not stop the team of a paid session.
  const unknown = await getCreditSession(2, { credit: "unknown" });
  await fulfillCheckout(database, unknown);
  expect(await getPayments(database)).toContainEqual(["pi_2", "active", null]);
});

test("a personal license that staff move during the payment stays with its person", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);
  const session = await getCreditSession(1);
  await database.update(purchase).set({ userId: "bob" });

  await fulfillCheckout(database, session);
  expect(await getPayments(database)).toEqual([
    ["pi_1", "active", null],
    ["pi_personal", "active", null],
  ]);
  expect(await hasPlus(database, "ada")).toBe(true);
  expect(await hasPlus(database, "bob")).toBe(true);
});

interface CreditCase {
  /** What Stripe gave back of the personal payment of 26700 cents. */
  refunded?: number;
  /** The status of each dispute of the personal payment. */
  disputes?: string[];
  /** What the checkout took off the price. */
  amount?: number;
  /** What happens to the personal license after the checkout starts. */
  change?: (database: Database) => Promise<unknown>;
}

test.each<[string, number, CreditCase]>([
  ["nothing about a credit that is right", 0, {}],
  // The checkout already saw the refund of a third.
  ["nothing about a smaller credit", 0, { refunded: 8900, amount: 17800 }],
  ["about a partial refund", 1, { refunded: 8900 }],
  ["about a full refund that waits", 1, { refunded: 26700 }],
  [
    "nothing about a dispute that is open or won",
    0,
    { disputes: ["under_review", "won"] },
  ],
  // The event of the dispute did not arrive, so the license is still active.
  ["about a lost dispute", 1, { disputes: ["won", "lost"] }],
  [
    "about a license that ended",
    1,
    {
      change: (database) =>
        database.update(purchase).set({ status: "refunded" }),
    },
  ],
  [
    "about a license that left the account",
    1,
    { change: (database) => database.update(purchase).set({ userId: "bob" }) },
  ],
  [
    "about a license that another team counts",
    1,
    {
      change: async (database) =>
        fulfillCheckout(database, await getCreditSession(2)),
    },
  ],
])("the payment of a team tells staff %s", async (...params) => {
  const [, warnings, { refunded = 0, disputes = [], amount, change }] = params;
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPersonalPurchase(database);
  const { stripe } = createFakeStripe(({ path }) => {
    if (path === "/v1/disputes") {
      const data = disputes.map((status) => ({ object: "dispute", status }));
      return { object: "list", has_more: false, data };
    }
    const id = path.split("/").at(-1);
    const personal = id === "pi_personal";
    return {
      id,
      object: "payment_intent",
      latest_charge: {
        id: `ch_${id}`,
        object: "charge",
        amount: 26700,
        amount_refunded: personal ? refunded : 0,
        disputed: personal && disputes.length > 0,
      },
    };
  });
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  const session = await getCreditSession(1, { amount });
  await change?.(database);

  // D1 saves the team, and its answer gets lost, so the next try must warn.
  const saved = await fulfillCheckout(database, session);
  expect(log).not.toHaveBeenCalled();
  const fulfill = () => fulfillAndSettle({ database, stripe, session });
  expect(await fulfill()).toEqual(saved);
  expect(log.mock.calls).toEqual(
    Array.from({ length: warnings }, () => [
      expect.stringMatching(/^A personal license took more off the price/),
      "purchaseId" in saved && saved.purchaseId,
      "personal",
    ]),
  );

  // A team that ended needs no check.
  log.mockClear();
  await database.update(purchase).set({ status: "refunded" });
  expect(await fulfill()).toMatchObject({ status: "ended" });
  expect(log).not.toHaveBeenCalled();
  log.mockRestore();
});

test("a purchase of a deleted account waits for staff", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  const session = await getSession({
    metadata: { user_id: "gone", license: "team" },
  });
  await fulfillCheckout(database, session);
  expect(await database.select().from(purchase)).toEqual([
    expect.objectContaining({ userId: null, license: "team" }),
  ]);
  expect(await database.select().from(team)).toEqual([
    expect.objectContaining({ ownerId: null }),
  ]);
  expect(await database.select().from(seat)).toEqual([]);
});

interface RefundState {
  /** Whether Stripe marks the charge as all refunded. */
  refunded: boolean;
  /** The status of each refund of the charge. */
  refunds: string[];
}

function createRefundAccount(state: RefundState) {
  return createFakeStripe((request) => {
    if (request.path === "/v1/charges/ch_1") {
      return { id: "ch_1", object: "charge", refunded: state.refunded };
    }
    if (request.path === "/v1/refunds") {
      return {
        object: "list",
        has_more: false,
        data: state.refunds.map((status, index) => ({
          id: `re_${index}`,
          object: "refund",
          status,
        })),
      };
    }
    return new Response("Not found", { status: 404 });
  });
}

async function getStatus(database: Database, id: string) {
  const row = await database
    .select({ status: purchase.status })
    .from(purchase)
    .where(eq(purchase.id, id))
    .get();
  return row?.status;
}

test("a full refund ends a purchase only when no refund waits", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
  });
  const state: RefundState = { refunded: true, refunds: ["succeeded"] };
  const { stripe, requests } = createRefundAccount(state);
  const settle = (paymentIntentId = "pi_1") =>
    settleRefunds({ database, stripe, paymentIntentId, chargeId: "ch_1" });

  // A payment of another account, or of the live site, has no purchase here,
  // and Stripe is not asked.
  expect(await settle("pi_other")).toBe(null);
  expect(requests).toEqual([]);
  expect(await getStatus(database, "order")).toBe("active");

  // A partial refund keeps the access.
  state.refunded = false;
  expect(await settle()).toBe(null);
  expect(await getStatus(database, "order")).toBe("active");

  // Stripe marks the charge as refunded while the second refund waits.
  state.refunded = true;
  state.refunds.push("pending");
  expect(await settle()).toBe(null);
  expect(await getStatus(database, "order")).toBe("active");

  state.refunds[1] = "succeeded";
  expect(await settle()).toEqual({ change: "ended", purchaseId: "order" });
  expect(await getStatus(database, "order")).toBe("refunded");
  expect(await hasPlus(database, "ada")).toBe(false);
  // A second event changes nothing more.
  expect(await settle()).toBe(null);
});

test("a full refund that fails later makes the purchase active again", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  // Ada had a personal license, and its amount counted toward a team.
  await database.insert(purchase).values([
    {
      id: "personal",
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_0",
      status: "upgraded",
    },
    {
      id: "order",
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_1",
      license: "team",
    },
  ]);
  await database.insert(team).values({
    id: "team",
    name: "Ada's team",
    ownerId: "ada",
    purchaseId: "order",
    creditPurchaseId: "personal",
  });
  await database.insert(seat).values({ teamId: "team", userId: "bob" });
  const state: RefundState = { refunded: true, refunds: ["succeeded"] };
  const { stripe } = createRefundAccount(state);
  const settle = () =>
    settleRefunds({
      database,
      stripe,
      paymentIntentId: "pi_1",
      chargeId: "ch_1",
    });

  // The full refund ends the team and gives back the personal license.
  await settle();
  expect(await getStatus(database, "order")).toBe("refunded");
  expect(await getStatus(database, "personal")).toBe("active");
  expect(await hasPlus(database, "bob")).toBe(false);

  // The bank returns the refund, so the payment is not refunded anymore.
  state.refunded = false;
  state.refunds = ["failed"];
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await settle()).toEqual({ change: "restored", purchaseId: "order" });
  // Staff check the refund, because the buyer got no money back.
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining("purchase becomes active again"),
    "order",
  );
  warn.mockRestore();
  expect(await settle()).toBe(null);
  expect(await getStatus(database, "order")).toBe("active");
  expect(await getStatus(database, "personal")).toBe("upgraded");
  expect(await hasPlus(database, "bob")).toBe(true);
});

test("an event that read an older state reads Stripe again after its change", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  // A full refund ended the purchase, and then it failed. Staff gave a second
  // full refund, and its event ended the purchase again before the event of the
  // failure, which read Stripe before the second refund, wrote.
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
    status: "refunded",
  });
  // The fake reads this once for each request of the charge, so the second
  // request sees the second refund.
  let chargeReads = 0;
  const state: RefundState = {
    get refunded() {
      chargeReads++;
      return chargeReads > 1;
    },
    refunds: ["failed", "succeeded"],
  };
  const { stripe } = createRefundAccount(state);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(
    await settleRefunds({
      database,
      stripe,
      paymentIntentId: "pi_1",
      chargeId: "ch_1",
    }),
  ).toEqual({ change: "ended", purchaseId: "order" });
  expect(await getStatus(database, "order")).toBe("refunded");
  expect(await hasPlus(database, "ada")).toBe(false);
  // The first pass made the purchase active again, and a refund did fail, so
  // the warning stands.
  expect(warn).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});

test("a read that fails after a restore still warns staff once", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
    status: "refunded",
  });
  // The refund failed. Stripe answers the first read of the charge, and then
  // fails until the event comes again.
  let down = true;
  let chargeReads = 0;
  const state: RefundState = {
    get refunded() {
      chargeReads++;
      if (down && chargeReads > 1) throw new Error("Stripe is down");
      return false;
    },
    refunds: ["failed"],
  };
  const { stripe } = createRefundAccount(state);
  const settle = () =>
    settleRefunds({
      database,
      stripe,
      paymentIntentId: "pi_1",
      chargeId: "ch_1",
    });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  await expect(settle()).rejects.toThrow();
  expect(await getStatus(database, "order")).toBe("active");
  expect(warn).toHaveBeenCalledTimes(1);
  // Stripe sends the event again, which finds the purchase active.
  down = false;
  expect(await settle()).toBe(null);
  expect(warn).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});

test("a restore that D1 does not confirm still warns staff", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
    status: "refunded",
  });
  const { stripe } = createRefundAccount({
    refunded: false,
    refunds: ["failed"],
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  // D1 can save a write and still answer with an error, and the retry of the
  // event then finds nothing to change.
  const batch = vi
    .spyOn(database, "batch")
    .mockRejectedValueOnce(new Error("D1 is down"));

  await expect(
    settleRefunds({
      database,
      stripe,
      paymentIntentId: "pi_1",
      chargeId: "ch_1",
    }),
  ).rejects.toThrow("D1 is down");
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining("purchase becomes active again"),
    "order",
  );
  batch.mockRestore();
  warn.mockRestore();
});

test("a team that is active again after its owner left has no owner", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
    license: "team",
  });
  await database.insert(team).values({
    id: "team",
    name: "Ada's team",
    ownerId: "ada",
    purchaseId: "order",
  });
  await database.insert(seat).values([
    { teamId: "team", userId: "ada" },
    { teamId: "team", userId: "bob" },
  ]);
  const state: RefundState = { refunded: true, refunds: ["succeeded"] };
  const { stripe } = createRefundAccount(state);
  const settle = () =>
    settleRefunds({
      database,
      stripe,
      paymentIntentId: "pi_1",
      chargeId: "ch_1",
    });

  await settle();
  // The team ended, so Ada can delete the account.
  await database.delete(user).where(eq(user.id, "ada"));
  state.refunded = false;
  state.refunds = ["failed"];
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(await settle()).toEqual({ change: "restored", purchaseId: "order" });
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining("team has no owner"),
    "order",
  );
  warn.mockRestore();
  expect(await hasPlus(database, "bob")).toBe(true);
});

test("a full refund of an upgraded personal license that fails stays upgraded", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database.insert(purchase).values([
    {
      id: "personal",
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_0",
      status: "upgraded",
    },
    {
      id: "order",
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_1",
      license: "team",
    },
  ]);
  await database.insert(team).values({
    id: "team",
    name: "Ada's team",
    ownerId: "ada",
    purchaseId: "order",
    creditPurchaseId: "personal",
  });
  const state: RefundState = { refunded: true, refunds: ["succeeded"] };
  const { stripe } = createRefundAccount(state);
  const settle = () =>
    settleRefunds({
      database,
      stripe,
      paymentIntentId: "pi_0",
      chargeId: "ch_1",
    });

  await settle();
  expect(await getStatus(database, "personal")).toBe("refunded");
  state.refunded = false;
  state.refunds = ["failed"];
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  await settle();
  warn.mockRestore();
  // Its amount still counts toward the active team.
  expect(await getStatus(database, "personal")).toBe("upgraded");
  expect(await getStatus(database, "order")).toBe("active");
});

test("a lost dispute ends the purchase", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
  });
  await endDisputedPurchase(database, "pi_2");
  expect(await getStatus(database, "order")).toBe("active");
  await endDisputedPurchase(database, "pi_1");
  expect(await getStatus(database, "order")).toBe("dispute_lost");
});

test("a lost dispute after a full refund stays when the refund fails", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
  });
  const state: RefundState = { refunded: true, refunds: ["succeeded"] };
  const { stripe } = createRefundAccount(state);
  const settle = () =>
    settleRefunds({
      database,
      stripe,
      paymentIntentId: "pi_1",
      chargeId: "ch_1",
    });

  await settle();
  expect(await getStatus(database, "order")).toBe("refunded");
  await endDisputedPurchase(database, "pi_1");
  expect(await getStatus(database, "order")).toBe("dispute_lost");
  // The refund fails, but the buyer kept the money of the dispute.
  state.refunded = false;
  state.refunds = ["failed"];
  expect(await settle()).toBe(null);
  expect(await getStatus(database, "order")).toBe("dispute_lost");
  expect(await hasPlus(database, "ada")).toBe(false);
});

interface PaymentState {
  /** The amount that Stripe gave back. */
  refunded: number;
  /** The status of each dispute of the charge. */
  disputes: string[];
}

/** A Stripe account with one payment, `pi_1`, of 26700 cents. */
function createPaymentAccount(state: PaymentState) {
  return createFakeStripe((request) => {
    const charge = {
      id: "ch_1",
      object: "charge",
      amount: 26700,
      amount_refunded: state.refunded,
      refunded: state.refunded === 26700,
      disputed: state.disputes.length > 0,
    };
    if (request.path === "/v1/payment_intents/pi_1") {
      return { id: "pi_1", object: "payment_intent", latest_charge: charge };
    }
    if (request.path === "/v1/charges/ch_1") return charge;
    const list = (data: unknown[]) => ({
      object: "list",
      has_more: false,
      data,
    });
    if (request.path === "/v1/refunds") {
      return list([{ id: "re_1", object: "refund", status: "succeeded" }]);
    }
    if (request.path === "/v1/disputes") {
      return list(
        state.disputes.map((status, index) => ({
          id: `dp_${index}`,
          object: "dispute",
          status,
        })),
      );
    }
    return new Response("Not found", { status: 404 });
  });
}

test("a refund or a lost dispute before the checkout ends the new purchase", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const session = await getSession();
  const state: PaymentState = { refunded: 0, disputes: [] };
  const { stripe, requests } = createPaymentAccount(state);
  const fulfill = () => fulfillAndSettle({ database, stripe, session });

  // A payment with no refund and no dispute reads the payment once.
  const result = await fulfill();
  expect(result).toMatchObject({ status: "fulfilled" });
  expect(requests.map((request) => request.path)).toEqual([
    "/v1/payment_intents/pi_1",
  ]);

  // Staff refunded it all before the webhook came, such as in an outage of the
  // webhook. The webhook found no purchase then, so the next fulfillment ends
  // it.
  state.refunded = 26700;
  expect(await fulfill()).toEqual({
    status: "ended",
    purchaseId: expect.any(String),
  });
  expect(
    await database.select({ status: purchase.status }).from(purchase),
  ).toEqual([{ status: "refunded" }]);
  expect(await hasPlus(database, "ada")).toBe(false);

  // A lost dispute of another payment, before its checkout.
  await database.delete(purchase);
  state.refunded = 0;
  state.disputes = ["won", "lost"];
  expect(await fulfill()).toMatchObject({ status: "ended" });
  expect(
    await database.select({ status: purchase.status }).from(purchase),
  ).toEqual([{ status: "dispute_lost" }]);
});

test("a partial refund before the checkout keeps the new purchase", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const session = await getSession();
  const { stripe } = createPaymentAccount({
    refunded: 13350,
    disputes: ["won"],
  });
  expect(await fulfillAndSettle({ database, stripe, session })).toMatchObject({
    status: "fulfilled",
  });
  expect(await hasPlus(database, "ada")).toBe(true);
});

test("a checkout replay that makes a team active again warns staff", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  // A full refund ended the team, its owner left, and the bank returned the
  // second half of the refund. The checkout event comes again before the event
  // of the failed refund.
  await database.insert(purchase).values({
    id: "order",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
    license: "team",
    status: "refunded",
  });
  await database.insert(team).values({
    id: "team",
    name: "Ada's team",
    purchaseId: "order",
  });
  const session = await getSession({
    metadata: { user_id: "ada", license: "team" },
  });
  const { stripe } = createPaymentAccount({ refunded: 13350, disputes: [] });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  expect(await fulfillAndSettle({ database, stripe, session })).toMatchObject({
    status: "fulfilled",
    purchaseId: "order",
  });
  expect(await getStatus(database, "order")).toBe("active");
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining("team has no owner"),
    "order",
  );
  warn.mockRestore();
});

test("a free checkout has no payment to settle", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPeople(database);
  const session = await getSession({ payment_intent: null, amount_total: 0 });
  const { stripe, requests } = createFakeStripe();
  expect(await fulfillAndSettle({ database, stripe, session })).toMatchObject({
    status: "fulfilled",
  });
  expect(requests).toEqual([]);
});
