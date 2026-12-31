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
import { createDatabase } from "./database.test-helper.ts";
import { price, promotion } from "./db-schema.ts";
import {
  getCountry,
  getCurrency,
  getCodeProblem,
  getOffer,
  getPrice,
  getPromotion,
} from "./offer.ts";

function requestFrom(country?: string) {
  const headers = new Headers();
  if (country) {
    headers.set("cf-ipcountry", country);
  }
  return new Request("https://ariakit.com/api/plus/offer", { headers });
}

test("the country comes from Cloudflare, and an unknown one has none", () => {
  expect(getCountry(requestFrom("de"))).toBe("DE");
  expect(getCountry(requestFrom("US"))).toBe("US");
  expect(getCountry(requestFrom("XX"))).toBe(null);
  expect(getCountry(requestFrom("T1"))).toBe(null);
  expect(getCountry(requestFrom("USA"))).toBe(null);
  expect(getCountry(requestFrom())).toBe(null);
});

test("each country pays in its currency, and others pay in dollars", () => {
  expect(getCurrency("GB")).toBe("gbp");
  expect(getCurrency("IN")).toBe("inr");
  expect(getCurrency("DE")).toBe("eur");
  expect(getCurrency("BG")).toBe("eur");
  expect(getCurrency("US")).toBe("usd");
  expect(getCurrency("BR")).toBe("usd");
  expect(getCurrency(null)).toBe("usd");
});

function addPrice(
  database: ReturnType<typeof createDatabase>,
  values: Omit<
    typeof price.$inferInsert,
    "stripePriceId" | "stripeProductId" | "license"
  > & { license?: "personal" | "team" },
) {
  const { license = "personal", currency, country } = values;
  return database.insert(price).values({
    license,
    stripePriceId: `price_${license}_${currency}_${country ?? "all"}`,
    stripeProductId: `prod_${license}`,
    ...values,
  });
}

test("a country takes its own price, then its currency, then dollars", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrice(database, { currency: "usd", country: "US", amount: 29700 });
  await addPrice(database, { currency: "usd", amount: 26700 });
  await addPrice(database, { currency: "gbp", amount: 21700 });
  await addPrice(database, { license: "team", currency: "usd", amount: 78900 });

  const amountFor = async (country: string | null) => {
    const found = await getPrice(database, { license: "personal", country });
    return found && [found.currency, found.amount];
  };
  expect(await amountFor("US")).toEqual(["usd", 29700]);
  expect(await amountFor("BR")).toEqual(["usd", 26700]);
  expect(await amountFor(null)).toEqual(["usd", 26700]);
  expect(await amountFor("GB")).toEqual(["gbp", 21700]);
  // No euro price yet, so Germany pays the dollar price.
  expect(await amountFor("DE")).toEqual(["usd", 26700]);
  expect(
    await getPrice(database, { license: "team", country: "US" }),
  ).toMatchObject({ currency: "usd", country: null, amount: 78900 });
});

test("a country price in another currency comes before other prices", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrice(database, { currency: "usd", amount: 26700 });
  await addPrice(database, { currency: "gbp", amount: 21700 });
  await addPrice(database, { currency: "usd", country: "IN", amount: 12300 });
  await addPrice(database, { currency: "usd", country: "GB", amount: 25000 });

  const amountFor = async (country: string) => {
    const found = await getPrice(database, { license: "personal", country });
    return found && [found.currency, found.amount];
  };
  expect(await amountFor("IN")).toEqual(["usd", 12300]);
  expect(await amountFor("GB")).toEqual(["usd", 25000]);
  // A price of the country in its own currency comes first.
  await addPrice(database, { currency: "inr", country: "IN", amount: 970000 });
  expect(await amountFor("IN")).toEqual(["inr", 970000]);
});

test("a license with no price has no offer", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrice(database, { currency: "eur", amount: 23700 });
  // Only a euro price, and no dollar price for everyone else.
  expect(await getPrice(database, { license: "personal", country: "US" })).toBe(
    null,
  );
  expect(await getOffer(database, { license: "team", country: "DE" })).toBe(
    null,
  );
});

test("the buyer gets the best promotion that the buyer can use", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  const now = new Date("2026-12-21T12:00:00Z");
  const past = new Date("2026-12-20T00:00:00Z");
  const future = new Date("2026-12-31T00:00:00Z");
  await database
    .insert(user)
    .values({ id: "ada", name: "", email: "ada@example.com" });
  let count = 0;
  const add = (
    values: Omit<typeof promotion.$inferInsert, "stripePromotionCodeId">,
  ) =>
    database.insert(promotion).values({
      stripePromotionCodeId: `promo_${++count}`,
      // Each one is a millisecond older than the next.
      createdAt: new Date(now.getTime() - 1000 + count),
      ...values,
    });
  await add({ id: "public", percentOff: 10, expiresAt: future });
  await add({ id: "ended", percentOff: 50, expiresAt: past });
  await add({ id: "used", percentOff: 40, maxRedemptions: 2, redemptions: 2 });
  await add({ id: "ada", percentOff: 20, userId: "ada" });
  await add({ id: "code", percentOff: 30, code: "SPRING" });
  await add({ id: "team", percentOff: 60, license: "team" });
  await add({ id: "same", percentOff: 10 });

  const best = async (params: {
    userId?: string;
    code?: string;
    team?: boolean;
  }) => {
    const found = await getPromotion(database, {
      license: params.team ? "team" : "personal",
      userId: params.userId,
      code: params.code,
      now,
    });
    return found?.id;
  };
  // Of two with 10%, the older one wins.
  expect(await best({})).toBe("public");
  expect(await best({ userId: "bob" })).toBe("public");
  expect(await best({ userId: "ada" })).toBe("ada");
  // A code from a link has any case.
  expect(await best({ userId: "ada", code: "spring" })).toBe("code");
  expect(await best({ code: "WINTER" })).toBe("public");
  expect(await best({ team: true })).toBe("team");
});

test("an offer has the price, the promotion, and the amount after it", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addPrice(database, { currency: "usd", amount: 26700 });
  await database
    .insert(promotion)
    .values({ percentOff: 15, stripePromotionCodeId: "promo_1" });
  expect(
    await getOffer(database, {
      license: "personal",
      country: "BR",
    }),
  ).toEqual({
    license: "personal",
    currency: "usd",
    amount: 26700,
    credit: 0,
    // 15% of $267 is $40.05.
    total: 22695,
    promotion: {
      id: expect.any(String),
      percentOff: 15,
      source: "sale",
      code: null,
      endsAt: null,
      left: null,
    },
  });
});

test("an offer says whom its promotion is for, and how long it lasts", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database.insert(user).values({
    id: "ada",
    name: "",
    email: "ada@example.com",
  });
  await addPrice(database, { currency: "usd", amount: 26700 });
  const endsAt = Date.now() + 60_000;
  await database.insert(promotion).values([
    {
      percentOff: 10,
      code: "SPRING",
      expiresAt: new Date(endsAt),
      maxRedemptions: 100,
      redemptions: 62,
      stripePromotionCodeId: "promo_1",
    },
    { percentOff: 20, userId: "ada", stripePromotionCodeId: "promo_2" },
  ]);
  const get = async (params: { userId?: string; code?: string }) => {
    const fields = { license: "personal", country: null, ...params } as const;
    return (await getOffer(database, fields))?.promotion;
  };
  expect(await get({})).toBe(null);
  expect(await get({ code: "spring" })).toMatchObject({
    source: "code",
    code: "SPRING",
    endsAt,
    left: 38,
  });
  expect(await get({ code: "spring", userId: "ada" })).toMatchObject({
    source: "account",
    code: null,
    endsAt: null,
    left: null,
  });
});

test("a page can say why a code takes nothing off", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  const now = new Date(1000);
  await database.insert(promotion).values([
    { percentOff: 10, code: "GOOD", stripePromotionCodeId: "promo_1" },
    {
      percentOff: 10,
      code: "OLD",
      expiresAt: now,
      stripePromotionCodeId: "promo_2",
    },
    {
      percentOff: 10,
      code: "FULL",
      maxRedemptions: 3,
      redemptions: 3,
      stripePromotionCodeId: "promo_3",
    },
  ]);
  const get = (code: string) => getCodeProblem(database, code, now);
  expect(await get("good")).toBe(null);
  expect(await get("old")).toBe("ended");
  expect(await get("FULL")).toBe("ended");
  expect(await get("typo")).toBe("unknown");
});
