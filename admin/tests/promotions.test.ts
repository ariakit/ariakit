/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test, vi } from "vitest";
import {
  createPromotion,
  endPromotion,
  listAccountPromotions,
  listPromotions,
} from "../src/promotions.ts";
import { getPromotionState } from "../src/rules.ts";
import { promotion } from "../src/schema.ts";
import { createTestDatabase, readLog, staffEmail } from "./helpers.ts";
import { createFakeStripe } from "./stripe.ts";

// A Stripe account that has both products and numbers each new object.
function createStripeAccount() {
  let count = 0;
  return createFakeStripe((request) => {
    count += 1;
    if (request.path.startsWith("/v1/products/")) {
      return { id: request.path.split("/").at(-1), object: "product" };
    }
    if (request.path === "/v1/coupons") {
      return { id: `coupon_${count}`, object: "coupon" };
    }
    if (request.path === "/v1/promotion_codes") {
      return { id: `promo_${count}`, object: "promotion_code" };
    }
    return { id: request.path.split("/").at(-1), object: "promotion_code" };
  });
}

const reason = "A sale for the launch.";
const empty = { license: "", endsOn: "", maxRedemptions: "" };

// The UTC day of a time, as a date field sends it.
function getDay(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}

test("a sale applies to everyone, and a code only to its links", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  const sale = crypto.randomUUID();
  expect(
    await createPromotion(database, stripe, {
      ...empty,
      changeId: sale,
      percentOff: "20",
      staffEmail,
      reason,
    }),
  ).toEqual({ ok: true });
  expect(requests).toEqual([
    {
      method: "POST",
      path: "/v1/coupons",
      body: { percent_off: "20", name: "20% off" },
      idempotencyKey: `${sale}-coupon`,
    },
    {
      method: "POST",
      path: "/v1/promotion_codes",
      // Stripe makes a code that no link has.
      body: { "promotion[type]": "coupon", "promotion[coupon]": "coupon_1" },
      idempotencyKey: `${sale}-code`,
    },
  ]);

  requests.length = 0;
  const tomorrow = getDay(Date.now() + 24 * 60 * 60 * 1000);
  const end = Date.parse(`${tomorrow}T00:00:00Z`) + 24 * 60 * 60 * 1000;
  const launch = crypto.randomUUID();
  await createPromotion(database, stripe, {
    changeId: launch,
    code: " launch-2027 ",
    license: "team",
    percentOff: "15",
    endsOn: tomorrow,
    maxRedemptions: "5",
    staffEmail,
    reason,
  });
  const posts = requests.filter((request) => request.method === "POST");
  expect(posts.map((request) => request.body)).toEqual([
    {
      percent_off: "15",
      name: "15% off",
      "applies_to[products][0]": "ariakit-plus-team",
    },
    {
      "promotion[type]": "coupon",
      "promotion[coupon]": "coupon_4",
      code: "LAUNCH-2027",
      expires_at: String(end / 1000),
      max_redemptions: "5",
    },
  ]);
  expect(
    (await listPromotions(database)).map(({ promotion }) => promotion),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: sale,
        userId: null,
        code: null,
        license: null,
        percentOff: 20,
        expiresAt: null,
        stripePromotionCodeId: "promo_2",
      }),
      expect.objectContaining({
        id: launch,
        code: "LAUNCH-2027",
        license: "team",
        expiresAt: new Date(end),
        maxRedemptions: 5,
      }),
    ]),
  );

  // A code names one promotion, also after it ends.
  requests.length = 0;
  expect(
    await createPromotion(database, stripe, {
      ...empty,
      changeId: crypto.randomUUID(),
      code: "Launch-2027",
      percentOff: "50",
      staffEmail,
      reason,
    }),
  ).toEqual({ ok: false, error: "codeTaken" });
  expect(requests).toEqual([]);
  expect(await readLog(database)).toEqual([
    expect.objectContaining({ action: "promotion", promotionId: sale }),
    expect.objectContaining({ action: "promotion", promotionId: launch }),
  ]);
});

test("a promotion for one account belongs to it", async () => {
  const database = await createTestDatabase();
  const { stripe } = createStripeAccount();
  const changeId = crypto.randomUUID();
  const params = {
    ...empty,
    changeId,
    userId: "ada",
    percentOff: "30",
    staffEmail,
    reason,
  };
  expect(await createPromotion(database, stripe, params)).toEqual({ ok: true });
  // The same form sent again creates nothing more.
  expect(await createPromotion(database, stripe, params)).toEqual({
    ok: false,
    error: "sent",
  });
  expect(await listAccountPromotions(database, "ada")).toEqual([
    expect.objectContaining({ id: changeId, userId: "ada", code: null }),
  ]);
  expect(await listAccountPromotions(database, "grace")).toEqual([]);
  expect(await readLog(database)).toEqual([
    expect.objectContaining({ action: "promotion", userId: "ada" }),
  ]);
  expect(
    await createPromotion(database, stripe, {
      ...params,
      changeId: crypto.randomUUID(),
      userId: "nobody",
    }),
  ).toEqual({ ok: false, error: "account" });
});

test("a promotion that the form gets wrong asks nothing of Stripe", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  const params = {
    ...empty,
    changeId: crypto.randomUUID(),
    percentOff: "20",
    staffEmail,
    reason,
  };
  const yesterday = getDay(Date.now() - 24 * 60 * 60 * 1000);
  for (const [values, error] of [
    [{ percentOff: "0" }, "percent"],
    [{ percentOff: "101" }, "percent"],
    [{ percentOff: "12.5" }, "percent"],
    [{ endsOn: yesterday }, "date"],
    [{ endsOn: "2027-02-30" }, "date"],
    [{ maxRedemptions: "0" }, "limit"],
    [{ code: "NO SPACES" }, "code"],
    [{ code: "AB" }, "code"],
    [{ code: "VIP", userId: "ada" }, "form"],
    [{ license: "company" }, "form"],
    [{ changeId: "1" }, "form"],
  ] as const) {
    expect(
      await createPromotion(database, stripe, { ...params, ...values }),
    ).toEqual({ ok: false, error });
  }
  expect(requests).toEqual([]);
  expect(await createPromotion(database, null, params)).toEqual({
    ok: false,
    error: "stripeKey",
  });
});

test("staff ends a promotion in Stripe and in D1", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  const changeId = crypto.randomUUID();
  await createPromotion(database, stripe, {
    ...empty,
    changeId,
    percentOff: "20",
    staffEmail,
    reason,
  });
  requests.length = 0;
  const end = { promotionId: changeId, staffEmail, reason: "The sale ended." };
  expect(await endPromotion(database, stripe, end)).toEqual({ ok: true });
  expect(requests).toEqual([
    expect.objectContaining({
      path: "/v1/promotion_codes/promo_2",
      body: { active: "false" },
    }),
  ]);
  const [row] = await listPromotions(database);
  expect(row && getPromotionState(row.promotion)).toBe("ended");
  expect(await endPromotion(database, stripe, end)).toEqual({
    ok: false,
    error: "unchanged",
  });
  expect(await readLog(database)).toEqual([
    expect.objectContaining({ action: "promotion" }),
    expect.objectContaining({ action: "end_promotion", promotionId: changeId }),
  ]);
});

test("an old promotion stays on the list, so staff can still end it", async () => {
  const database = await createTestDatabase();
  for (let i = 0; i <= 100; i++) {
    await database.insert(promotion).values({
      id: `promotion-${i}`,
      percentOff: 10,
      stripePromotionCodeId: `promo_${i}`,
      createdAt: new Date(i * 1000),
    });
  }
  const listed = await listPromotions(database);
  expect(listed).toHaveLength(101);
  expect(listed.at(-1)?.promotion).toEqual(
    expect.objectContaining({ id: "promotion-0", state: "active" }),
  );
});

test("a promotion form sent again after Stripe forgot its key asks nothing of Stripe", async () => {
  const database = await createTestDatabase();
  const params = {
    ...empty,
    changeId: crypto.randomUUID(),
    percentOff: "20",
    staffEmail,
    reason,
  };
  await createPromotion(database, createStripeAccount().stripe, params);
  // A new fake Stripe has no idempotency key, as after a day.
  const later = createStripeAccount();
  expect(await createPromotion(database, later.stripe, params)).toEqual({
    ok: false,
    error: "sent",
  });
  expect(later.requests).toEqual([]);
  expect(await listPromotions(database)).toHaveLength(1);
});

test("a saved promotion form answers that it was sent after its day passes", async () => {
  const database = await createTestDatabase();
  const { stripe, requests } = createStripeAccount();
  const day = 24 * 60 * 60 * 1000;
  // Noon in UTC, so the test never runs across the end of the day.
  const noon = Date.UTC(2030, 0, 15, 12);
  vi.useFakeTimers({ now: noon, toFake: ["Date"] });
  try {
    const params = {
      ...empty,
      changeId: crypto.randomUUID(),
      userId: "ada",
      percentOff: "20",
      // Its last day is today, in UTC.
      endsOn: getDay(noon),
      staffEmail,
      reason,
    };
    expect(await createPromotion(database, stripe, params)).toEqual({
      ok: true,
    });
    const sent = requests.length;
    vi.setSystemTime(noon + day);
    expect(await createPromotion(database, stripe, params)).toEqual({
      ok: false,
      error: "sent",
    });
    // Also when its account changed since.
    expect(
      await createPromotion(database, stripe, { ...params, userId: "nobody" }),
    ).toEqual({ ok: false, error: "sent" });
    // A new form with that day is too late.
    expect(
      await createPromotion(database, stripe, {
        ...params,
        changeId: crypto.randomUUID(),
      }),
    ).toEqual({ ok: false, error: "date" });
    expect(requests).toHaveLength(sent);
    expect(await readLog(database)).toHaveLength(1);
  } finally {
    vi.useRealTimers();
  }
});

test("a promotion that loses its code to another form stops applying in Stripe", async () => {
  const database = await createTestDatabase();
  // Another staff person saves the same code while Stripe creates this one.
  const racing = createFakeStripe(async (request) => {
    if (request.path === "/v1/promotion_codes") {
      await database.insert(promotion).values({
        id: crypto.randomUUID(),
        code: "LAUNCH",
        percentOff: 10,
        stripePromotionCodeId: "promo_other",
      });
      return { id: "promo_late", object: "promotion_code" };
    }
    if (request.path === "/v1/coupons") {
      return { id: "coupon_late", object: "coupon" };
    }
    return { id: request.path.split("/").at(-1), object: "promotion_code" };
  });
  expect(
    await createPromotion(database, racing.stripe, {
      ...empty,
      changeId: crypto.randomUUID(),
      code: "LAUNCH",
      percentOff: "20",
      staffEmail,
      reason,
    }),
  ).toEqual({ ok: false, error: "codeTaken" });
  expect(racing.requests.at(-1)).toEqual(
    expect.objectContaining({
      path: "/v1/promotion_codes/promo_late",
      body: { active: "false" },
    }),
  );
  expect(await readLog(database)).toEqual([]);
});
