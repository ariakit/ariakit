/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { getPayment, getRefundable, refundPurchase } from "../src/refunds.ts";
import { purchase, seat, team } from "../src/schema.ts";
import { getTeam } from "../src/teams.ts";
import {
  addPurchase,
  createTestDatabase,
  readLog,
  readPurchases,
  staffEmail,
} from "./helpers.ts";
import type { StripeRequest } from "./stripe.ts";
import { createFakeStripe, stripeError } from "./stripe.ts";

// One charge for each payment intent, which refunds add up on. `forget` gives a
// client that has lost every idempotency key, as Stripe does after a day.
function createStripeAccount(amounts: Record<string, number>) {
  const refunded: Record<string, number> = {};
  const refunds: Record<string, Array<Record<string, unknown>>> = {};
  const getCharge = (intent: string) => ({
    id: `ch_${intent}`,
    object: "charge",
    refunded: refunded[intent] === amounts[intent],
  });
  const answer = (request: StripeRequest) => {
    const intent = request.path.match(/^\/v1\/payment_intents\/(\w+)/)?.[1];
    if (intent) {
      return {
        id: intent,
        latest_charge: {
          id: `ch_${intent}`,
          amount: amounts[intent],
          amount_refunded: refunded[intent] ?? 0,
          currency: "usd",
        },
      };
    }
    if (request.method === "GET") {
      const query = new URL(request.path, "https://api.stripe.com");
      const listed = query.searchParams.get("payment_intent") ?? "";
      // Stripe gives the charge as an id unless the request expands it.
      const expanded = query.searchParams.get("expand[0]") === "data.charge";
      const data = (refunds[listed] ?? []).map((item) => ({
        ...item,
        charge: expanded ? getCharge(listed) : `ch_${listed}`,
      }));
      return { object: "list", data, has_more: false, url: "/v1/refunds" };
    }
    const paymentIntent = request.body.payment_intent ?? "";
    const total = amounts[paymentIntent];
    if (total == null) return stripeError("resource_missing", 404);
    const before = refunded[paymentIntent] ?? 0;
    const amount = Number(request.body.amount ?? total - before);
    if (before + amount > total) return stripeError("amount_too_large");
    refunded[paymentIntent] = before + amount;
    const refund = {
      id: `re_${paymentIntent}_${before}`,
      object: "refund",
      amount,
      currency: "usd",
      status: "succeeded",
      metadata: {
        purchase_id: request.body["metadata[purchase_id]"],
        log_id: request.body["metadata[log_id]"],
      },
    };
    refunds[paymentIntent] = [...(refunds[paymentIntent] ?? []), refund];
    return { ...refund, charge: getCharge(paymentIntent) };
  };
  return {
    ...createFakeStripe(answer),
    forget: () => createFakeStripe(answer),
  };
}

const reason = "The buyer asked for it.";

async function addPersonalPurchase(
  database: Awaited<ReturnType<typeof createTestDatabase>>,
) {
  await addPurchase(database, {
    id: "personal",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_personal",
    amount: 29_700,
    currency: "usd",
  });
}

test("a refund that leaves money keeps the purchase, and the last one ends it", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  const { stripe, requests } = createStripeAccount({ pi_personal: 32_076 });
  const first = crypto.randomUUID();
  const params = {
    userId: "ada",
    purchaseId: "personal",
    refundId: first,
    amount: "73.15",
    currency: "usd",
    staffEmail,
    reason,
  };
  expect(await refundPurchase(database, stripe, params)).toEqual({
    ok: true,
    full: false,
    pending: false,
  });
  expect(requests).toEqual([
    // The refunds of the payment, to find one that this form made before.
    expect.objectContaining({
      method: "GET",
      path: expect.stringContaining("/v1/refunds?payment_intent=pi_personal"),
    }),
    {
      method: "POST",
      path: "/v1/refunds",
      body: {
        payment_intent: "pi_personal",
        amount: "7315",
        "metadata[purchase_id]": "personal",
        "metadata[log_id]": first,
        "expand[0]": "charge",
      },
      idempotencyKey: first,
    },
  ]);
  // The same form sent again refunds and logs once.
  expect(await refundPurchase(database, stripe, params)).toEqual({
    ok: false,
    error: "sent",
  });
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "personal", status: "active" }),
  ]);
  expect(await getPayment(stripe, "pi_personal")).toEqual({
    amount: 32_076,
    refunded: 7_315,
    currency: "usd",
  });

  // With no amount, Stripe refunds all that remains.
  requests.length = 0;
  const last = crypto.randomUUID();
  expect(
    await refundPurchase(database, stripe, {
      ...params,
      refundId: last,
      amount: "",
    }),
  ).toEqual({ ok: true, full: true, pending: false });
  expect(requests[1]?.body).not.toHaveProperty("amount");
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "personal", status: "refunded" }),
  ]);
  expect(await readLog(database)).toEqual([
    expect.objectContaining({
      id: first,
      action: "refund",
      userId: "ada",
      purchaseId: "personal",
      amount: 7_315,
      currency: "usd",
      reason,
      staffEmail,
    }),
    expect.objectContaining({
      id: last,
      action: "full_refund",
      amount: 24_761,
    }),
  ]);
  // An ended purchase has nothing to refund here.
  expect(
    await refundPurchase(database, stripe, {
      ...params,
      refundId: crypto.randomUUID(),
    }),
  ).toEqual({ ok: false, error: "refund" });
});

test("a full refund of a team ends its seats and gives back the credit", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  await addPurchase(database, {
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_team",
    license: "team",
    amount: 58_200,
    currency: "usd",
  });
  await database
    .update(purchase)
    .set({ status: "upgraded" })
    .where(eq(purchase.id, "personal"));
  await database.insert(team).values({
    id: "team",
    name: "Ada's Team",
    ownerId: "ada",
    purchaseId: "order",
    creditPurchaseId: "personal",
  });
  await database.insert(seat).values({ teamId: "team", userId: "grace" });
  const { stripe } = createStripeAccount({ pi_team: 62_856 });

  expect(
    await refundPurchase(database, stripe, {
      userId: "ada",
      purchaseId: "order",
      refundId: crypto.randomUUID(),
      amount: "",
      currency: "usd",
      staffEmail,
      reason,
    }),
  ).toEqual({ ok: true, full: true, pending: false });
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "order", status: "refunded" }),
    expect.objectContaining({ id: "personal", status: "active" }),
  ]);
  // The history of the team shows the refund that ended it.
  expect((await getTeam(database, "team"))?.history).toEqual([
    expect.objectContaining({ action: "full_refund", teamId: "team" }),
  ]);
});

test("a license that more teams had counts toward the active one of its person", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  await database
    .update(purchase)
    .set({ status: "upgraded" })
    .where(eq(purchase.id, "personal"));
  // The first team got a refund. The second one is of Grace, who had the
  // license before staff moved it to Ada.
  for (const id of ["ended", "other", "active"]) {
    await addPurchase(database, {
      id,
      userId: id === "other" ? "grace" : "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: `pi_${id}`,
      license: "team",
      status: id === "ended" ? "refunded" : "active",
    });
    await database.insert(team).values({
      id,
      name: id,
      ownerId: "ada",
      purchaseId: id,
      creditPurchaseId: "personal",
    });
  }
  const params = { userId: "ada", purchaseId: "personal" };
  expect(await getRefundable(database, params)).toMatchObject({
    creditTeam: { id: "active" },
  });
});

test("a refund that Stripe refuses or that the dashboard cannot make logs nothing", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  await addPurchase(database, {
    id: "legacy",
    userId: "ada",
    stripeAccount: "legacy",
    stripePaymentId: "pi_legacy",
  });
  await addPurchase(database, {
    id: "grant",
    userId: "ada",
    grantReason: "A gift",
  });
  const { stripe, requests } = createStripeAccount({ pi_personal: 32_076 });
  const params = {
    userId: "ada",
    purchaseId: "personal",
    refundId: crypto.randomUUID(),
    amount: "",
    currency: "usd",
    staffEmail,
    reason,
  };
  for (const [values, error] of [
    [{ amount: "400" }, "stripe"],
    [{ amount: "73,15" }, "amount"],
    [{ purchaseId: "legacy" }, "refund"],
    [{ purchaseId: "grant" }, "refund"],
    // The purchase must belong to the account of the page.
    [{ userId: "grace" }, "refund"],
    [{ refundId: "1" }, "form"],
    [{ amount: "10", currency: "US$" }, "form"],
    [{ reason: "" }, "reason"],
  ] as const) {
    expect(
      await refundPurchase(database, stripe, {
        ...params,
        ...values,
        refundId: "refundId" in values ? values.refundId : crypto.randomUUID(),
      }),
    ).toEqual({ ok: false, error });
  }
  expect(requests).toHaveLength(2);
  expect(await refundPurchase(database, null, params)).toEqual({
    ok: false,
    error: "stripeKey",
  });
  expect(await readLog(database)).toEqual([]);
  expect(await readPurchases(database)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "personal", status: "active" }),
    ]),
  );
});

test("a refund that Stripe sends later says so, and one that failed logs nothing", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  const answer = (status: string, amount: number, refunded: boolean) =>
    createFakeStripe((request) => {
      if (request.method === "GET") {
        return {
          object: "list",
          data: [],
          has_more: false,
          url: "/v1/refunds",
        };
      }
      return {
        id: `re_${status}_${amount}`,
        object: "refund",
        amount,
        currency: "usd",
        status,
        charge: { id: "ch_pi_personal", object: "charge", refunded },
      };
    }).stripe;
  const params = {
    userId: "ada",
    purchaseId: "personal",
    currency: "usd",
    staffEmail,
    reason,
  };
  for (const status of ["failed", "canceled"]) {
    expect(
      await refundPurchase(database, answer(status, 32_076, true), {
        ...params,
        amount: "",
        refundId: crypto.randomUUID(),
      }),
    ).toEqual({ ok: false, error: "stripe" });
  }
  expect(await readLog(database)).toEqual([]);

  const partial = { ...params, amount: "10", refundId: crypto.randomUUID() };
  const stripe = answer("pending", 1000, false);
  expect(await refundPurchase(database, stripe, partial)).toEqual({
    ok: true,
    full: false,
    pending: true,
  });
  // The same form sent again refunds nothing more.
  expect(await refundPurchase(database, stripe, partial)).toEqual({
    ok: false,
    error: "sent",
  });
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "personal", status: "active" }),
  ]);

  // A pending refund of all that remained keeps the purchase too, until Stripe
  // sends the money.
  expect(
    await refundPurchase(database, answer("pending", 31_076, true), {
      ...params,
      amount: "",
      refundId: crypto.randomUUID(),
    }),
  ).toEqual({ ok: true, full: true, pending: true });
  expect(await readLog(database)).toEqual([
    expect.objectContaining({ action: "refund_pending", amount: 1000 }),
    expect.objectContaining({ action: "full_refund_pending", amount: 31_076 }),
  ]);
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "personal", status: "active" }),
  ]);
});

test("a refund that Stripe made but D1 did not save says so", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  const account = createStripeAccount({ pi_personal: 32_076 });
  const { stripe, requests } = account;
  const params = {
    userId: "ada",
    purchaseId: "personal",
    refundId: crypto.randomUUID(),
    amount: "",
    currency: "usd",
    staffEmail,
    reason,
  };
  // Only the batch of the log entry fails. Drizzle reads through its own copy
  // of the client.
  const failing = new Proxy(database, {
    get(target, key, receiver) {
      if (key !== "$client") {
        return Reflect.get(target, key, receiver);
      }
      return new Proxy(target.$client, {
        get(client, name, clientReceiver) {
          if (name !== "batch") {
            return Reflect.get(client, name, clientReceiver);
          }
          return () => Promise.reject(new Error("D1 is down"));
        },
      });
    },
  });
  expect(await refundPurchase(failing, stripe, params)).toEqual({
    ok: false,
    error: "refundSaved",
  });
  expect(requests).toHaveLength(2);
  expect(await readLog(database)).toEqual([]);

  // The same form, edited and sent again after Stripe forgot its key, finds the
  // refund by its log id, logs it with its own amount, and answers that the
  // form was sent before. Stripe makes no other refund.
  const later = account.forget();
  expect(
    await refundPurchase(database, later.stripe, {
      ...params,
      amount: "10",
      reason: "The buyer asked again.",
    }),
  ).toEqual({ ok: false, error: "sent" });
  expect(later.requests).toEqual([expect.objectContaining({ method: "GET" })]);
  expect(await readLog(database)).toEqual([
    // The reason of the first send was never saved, so the entry keeps the
    // reason of this one.
    expect.objectContaining({
      id: params.refundId,
      action: "full_refund",
      amount: 32_076,
      reason: "The buyer asked again.",
    }),
  ]);
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "personal", status: "refunded" }),
  ]);
});

test("a refund that the webhook ended before its log was saved logs on a second send", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  const account = createStripeAccount({ pi_personal: 32_076 });
  const params = {
    userId: "ada",
    purchaseId: "personal",
    refundId: crypto.randomUUID(),
    amount: "",
    currency: "usd",
    staffEmail,
    reason,
  };
  // Stripe refunded it all, and the log entry failed to save.
  const failing = new Proxy(database, {
    get(target, key, receiver) {
      if (key !== "$client") {
        return Reflect.get(target, key, receiver);
      }
      return new Proxy(target.$client, {
        get(client, name, clientReceiver) {
          if (name !== "batch") {
            return Reflect.get(client, name, clientReceiver);
          }
          return () => Promise.reject(new Error("D1 is down"));
        },
      });
    },
  });
  expect(await refundPurchase(failing, account.stripe, params)).toEqual({
    ok: false,
    error: "refundSaved",
  });
  // The webhook of the site ends the purchase.
  await database
    .update(purchase)
    .set({ status: "refunded" })
    .where(eq(purchase.id, "personal"));

  // Another form refunds nothing for the ended purchase.
  const other = account.forget();
  expect(
    await refundPurchase(database, other.stripe, {
      ...params,
      refundId: crypto.randomUUID(),
    }),
  ).toEqual({ ok: false, error: "refund" });
  expect(other.requests.map((request) => request.method)).toEqual(["GET"]);

  // The same form finds its refund and logs it.
  const later = account.forget();
  expect(await refundPurchase(database, later.stripe, params)).toEqual({
    ok: false,
    error: "sent",
  });
  expect(later.requests.map((request) => request.method)).toEqual(["GET"]);
  expect(await readLog(database)).toEqual([
    expect.objectContaining({
      id: params.refundId,
      action: "full_refund",
      amount: 32_076,
    }),
  ]);
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "personal", status: "refunded" }),
  ]);
});

test("a refund form sent again finds its refund in Stripe, also a failed or pending one", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  const refundId = crypto.randomUUID();
  // Stripe forgot the key of this form, but still lists its refund.
  const withEarlier = (status: string) =>
    createFakeStripe((request) => {
      if (request.method !== "GET") {
        return stripeError("refund_not_expected");
      }
      const refund = {
        id: `re_${status}`,
        object: "refund",
        amount: 1000,
        currency: "usd",
        status,
        metadata: { purchase_id: "personal", log_id: refundId },
        charge: { id: "ch_pi_personal", object: "charge", refunded: false },
      };
      return {
        object: "list",
        data: [refund],
        has_more: false,
        url: "/v1/refunds",
      };
    });
  const params = {
    userId: "ada",
    purchaseId: "personal",
    refundId,
    amount: "",
    currency: "usd",
    staffEmail,
    reason,
  };
  const failed = withEarlier("failed");
  expect(await refundPurchase(database, failed.stripe, params)).toEqual({
    ok: false,
    error: "stripe",
  });
  expect(await readLog(database)).toEqual([]);
  const pending = withEarlier("pending");
  expect(await refundPurchase(database, pending.stripe, params)).toEqual({
    ok: false,
    error: "sent",
  });
  // Neither send asked Stripe for another refund.
  expect(
    [...failed.requests, ...pending.requests].map((request) => request.method),
  ).toEqual(["GET", "GET"]);
  expect(await readLog(database)).toEqual([
    expect.objectContaining({
      id: refundId,
      action: "refund_pending",
      amount: 1000,
    }),
  ]);
  expect(await readPurchases(database)).toEqual([
    expect.objectContaining({ id: "personal", status: "active" }),
  ]);
});

test("a refund form sent again after its refund was saved refunds nothing more", async () => {
  const database = await createTestDatabase();
  await addPersonalPurchase(database);
  const { stripe, requests } = createStripeAccount({ pi_personal: 32_076 });
  const params = {
    userId: "ada",
    purchaseId: "personal",
    refundId: crypto.randomUUID(),
    amount: "",
    currency: "usd",
    staffEmail,
    reason,
  };
  expect(await refundPurchase(database, stripe, params)).toEqual({
    ok: true,
    full: true,
    pending: false,
  });
  // Such as after a network error, when the purchase already ended, and with
  // any amount.
  for (const amount of ["", "10"]) {
    expect(
      await refundPurchase(database, stripe, { ...params, amount }),
    ).toEqual({ ok: false, error: "sent" });
  }
  expect(requests).toHaveLength(2);
  expect(await readLog(database)).toHaveLength(1);
});
