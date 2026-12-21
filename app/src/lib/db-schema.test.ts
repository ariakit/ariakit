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
import { invitation, price, promotion, purchase, team } from "./db-schema.ts";

function refusal(message: string) {
  return { cause: { message: expect.stringContaining(message) } };
}

test("a license has one price for each currency and country", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  let stripeIds = 0;
  const addPrice = (values: Partial<typeof price.$inferInsert>) =>
    database.insert(price).values({
      license: "personal",
      currency: "usd",
      amount: 26700,
      stripePriceId: `price_${++stripeIds}`,
      stripeProductId: "prod_1",
      ...values,
    });
  await addPrice({});
  await addPrice({ country: "US", amount: 29700 });
  await addPrice({ license: "team", amount: 78900 });
  await addPrice({ currency: "eur", amount: 23700 });

  // The price for all other countries has no country, and SQLite lets empty
  // values repeat in a unique index.
  await expect(addPrice({})).rejects.toMatchObject(
    refusal("UNIQUE constraint failed: price.license, price.currency"),
  );
  await expect(addPrice({ country: "US" })).rejects.toMatchObject(
    refusal(
      "UNIQUE constraint failed: price.license, price.currency, price.country",
    ),
  );
  await expect(addPrice({ stripePriceId: "price_1" })).rejects.toMatchObject(
    refusal("UNIQUE constraint failed: price.stripe_price_id"),
  );
  const invalid = [
    [{ amount: 0 }, "price_amount_check"],
    [{ currency: "USD" }, "price_currency_check"],
    [{ currency: "dollar" }, "price_currency_check"],
    [{ country: "us" }, "price_country_check"],
  ] as const;
  for (const [values, check] of invalid) {
    await expect(addPrice(values)).rejects.toMatchObject(refusal(check));
  }
});

test("a promotion is public, for one account, or for a code", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database
    .insert(user)
    .values({ id: "ada", name: "", email: "ada@example.com" });
  let stripeIds = 0;
  const addPromotion = (values: Partial<typeof promotion.$inferInsert>) =>
    database.insert(promotion).values({
      percentOff: 20,
      stripePromotionCodeId: `promo_${++stripeIds}`,
      ...values,
    });
  await addPromotion({});
  await addPromotion({ userId: "ada", maxRedemptions: 1 });
  await addPromotion({ code: "LAUNCH", license: "team" });

  // A code names one promotion, also after it ends.
  await expect(addPromotion({ code: "LAUNCH" })).rejects.toMatchObject(
    refusal("UNIQUE constraint failed: promotion.code"),
  );
  const invalid = [
    [{ userId: "ada", code: "ADA" }, "promotion_audience_check"],
    [{ code: "launch" }, "promotion_code_check"],
    [{ percentOff: 0 }, "promotion_percentOff_check"],
    [{ percentOff: 101 }, "promotion_percentOff_check"],
    [{ maxRedemptions: 0 }, "promotion_maxRedemptions_check"],
  ] as const;
  for (const [values, check] of invalid) {
    await expect(addPromotion(values)).rejects.toMatchObject(refusal(check));
  }
});

test("a team has one invitation for each address, in lowercase", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database
    .insert(user)
    .values({ id: "ada", name: "", email: "ada@example.com" });
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    grantReason: "A gift",
    license: "team",
  });
  await database.insert(team).values({
    id: "team",
    name: "Ada's Team",
    ownerId: "ada",
    purchaseId: "order",
  });
  const invite = (email: string) =>
    database
      .insert(invitation)
      .values({ teamId: "team", email, expiresAt: new Date() });
  await invite("bob@example.com");

  await expect(invite("bob@example.com")).rejects.toMatchObject(
    refusal("UNIQUE constraint failed: invitation.team_id, invitation.email"),
  );
  await expect(invite("Bob@example.com")).rejects.toMatchObject(
    refusal("invitation_email_check"),
  );
});
