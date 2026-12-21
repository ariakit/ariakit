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
import { expect, test } from "vitest";
import { user } from "./auth-schema.ts";
import { createDatabase } from "./database.test-helper.ts";
import { purchase, seat, team } from "./db-schema.ts";
import { getEndPurchaseQueries, hasPlus } from "./plus.ts";

function refusal(message: string) {
  return { cause: { message: expect.stringContaining(message) } };
}

test("a person has Plus while one of their purchases is active", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database.insert(user).values([
    { id: "ada", name: "", email: "ada@example.com" },
    { id: "bob", name: "", email: "bob@example.com" },
  ]);
  expect(await hasPlus(database, "ada")).toBe(false);

  await database.insert(purchase).values([
    {
      userId: "ada",
      stripeAccount: "legacy",
      stripePaymentId: "pi_1",
      status: "refunded",
    },
    {
      userId: "ada",
      stripeAccount: "fz-llc",
      stripePaymentId: "pi_2",
      status: "dispute_lost",
    },
    { userId: "bob", stripeAccount: "fz-llc", stripePaymentId: "pi_3" },
  ]);
  expect(await hasPlus(database, "ada")).toBe(false);
  expect(await hasPlus(database, "bob")).toBe(true);

  await database
    .insert(purchase)
    .values({ userId: "ada", grantReason: "A subscriber of the old site" });
  expect(await hasPlus(database, "ada")).toBe(true);
});

test("the database keeps one row for each payment", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  const payment = { stripeAccount: "legacy", stripePaymentId: "pi_1" } as const;
  await database.insert(purchase).values(payment);

  // The same payment event can come twice.
  await expect(database.insert(purchase).values(payment)).rejects.toMatchObject(
    refusal("UNIQUE constraint failed"),
  );
  // Each Stripe account has its own payments.
  await database
    .insert(purchase)
    .values({ ...payment, stripeAccount: "fz-llc" });
  // A row has a payment in one Stripe account or a reason for the grant.
  const invalidRows: (typeof purchase.$inferInsert)[] = [
    {},
    { ...payment, stripePaymentId: "pi_2", grantReason: "A gift" },
    { stripePaymentId: "pi_2" },
    { stripeAccount: "legacy", grantReason: "A gift" },
  ];
  for (const row of invalidRows) {
    await expect(database.insert(purchase).values(row)).rejects.toMatchObject(
      refusal("purchase_origin_check"),
    );
  }
});

test("a purchase stays after the person deletes the account", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database
    .insert(user)
    .values({ id: "ada", name: "", email: "ada@example.com" });
  await database
    .insert(purchase)
    .values({ id: "first", userId: "ada", grantReason: "A gift" });

  await database.delete(user).where(eq(user.id, "ada"));

  const rows = await database.select().from(purchase);
  expect(rows).toMatchObject([{ id: "first", userId: null }]);
});

// Ada buys a team license, and the team gives seats to her and to Bob.
async function addTeam(database: ReturnType<typeof createDatabase>) {
  await database.insert(user).values([
    { id: "ada", name: "", email: "ada@example.com" },
    { id: "bob", name: "", email: "bob@example.com" },
    { id: "cid", name: "", email: "cid@example.com" },
  ]);
  await database.insert(purchase).values({
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_1",
    license: "team",
  });
  await database.insert(team).values({
    id: "team",
    name: "Ada's Team",
    ownerId: "ada",
    purchaseId: "order",
  });
  await database.insert(seat).values([
    { teamId: "team", userId: "ada" },
    { teamId: "team", userId: "bob" },
  ]);
}

test("a team gives Plus to each person with a seat while its purchase is active", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addTeam(database);
  const people = ["ada", "bob", "cid"];
  const withPlus = async () => {
    const values = await Promise.all(people.map((id) => hasPlus(database, id)));
    return people.filter((_, index) => values[index]);
  };
  expect(await withPlus()).toEqual(["ada", "bob"]);

  // The owner manages the team without a seat.
  await database.delete(seat).where(eq(seat.userId, "ada"));
  expect(await withPlus()).toEqual(["bob"]);

  // A full refund of the team ends Plus for each seat.
  await database
    .update(purchase)
    .set({ status: "refunded" })
    .where(eq(purchase.id, "order"));
  expect(await withPlus()).toEqual([]);
});

test("a purchase gives Plus by itself only while it is personal and active", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await database
    .insert(user)
    .values({ id: "ada", name: "", email: "ada@example.com" });
  await database.insert(purchase).values([
    // A team license with no team yet.
    { userId: "ada", grantReason: "A gift", license: "team" },
    // A personal license that became a team.
    { userId: "ada", grantReason: "A gift", status: "upgraded" },
  ]);
  expect(await hasPlus(database, "ada")).toBe(false);
  expect(await hasPlus(database, "nobody")).toBe(false);
});

test("a purchase makes one team, and a person has one seat in a team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addTeam(database);

  // The same payment event can come twice.
  const sameTeam = { name: "Ada's Team", ownerId: "ada", purchaseId: "order" };
  await expect(database.insert(team).values(sameTeam)).rejects.toMatchObject(
    refusal("UNIQUE constraint failed: team.purchase_id"),
  );
  await expect(
    database.insert(seat).values({ teamId: "team", userId: "bob" }),
  ).rejects.toMatchObject(
    refusal("UNIQUE constraint failed: seat.team_id, seat.user_id"),
  );
  // A personal purchase counts toward one team only.
  await database.insert(purchase).values([
    { id: "personal", userId: "ada", grantReason: "A gift" },
    { id: "second", userId: "ada", grantReason: "A gift", license: "team" },
  ]);
  await database
    .update(team)
    .set({ creditPurchaseId: "personal" })
    .where(eq(team.id, "team"));
  await expect(
    database.insert(team).values({
      ...sameTeam,
      purchaseId: "second",
      creditPurchaseId: "personal",
    }),
  ).rejects.toMatchObject(
    refusal("UNIQUE constraint failed: team.credit_purchase_id"),
  );
});

test("a deleted account frees its seat and leaves its teams without an owner", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addTeam(database);

  await database.delete(user).where(eq(user.id, "bob"));
  const seats = await database.select({ userId: seat.userId }).from(seat);
  expect(seats).toEqual([{ userId: "ada" }]);

  // The deletion check in auth.ts stops this for the owner of an active team.
  await database.delete(user).where(eq(user.id, "ada"));
  const teams = await database.select({ ownerId: team.ownerId }).from(team);
  expect(teams).toEqual([{ ownerId: null }]);
});

test("an ended team gives back the personal license that counted toward it", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addTeam(database);
  await database.insert(purchase).values([
    {
      id: "personal",
      userId: "ada",
      grantReason: "A gift",
      status: "upgraded",
    },
    { id: "other", userId: "bob", grantReason: "A gift", status: "upgraded" },
  ]);
  await database
    .update(team)
    .set({ creditPurchaseId: "personal" })
    .where(eq(team.id, "team"));
  const end = async (purchaseId: string) => {
    for (const query of getEndPurchaseQueries(database, {
      purchaseId,
      status: "refunded",
    })) {
      await query;
    }
  };
  const readStatus = async () => {
    const rows = await database
      .select({ id: purchase.id, status: purchase.status })
      .from(purchase)
      .orderBy(purchase.id);
    return Object.fromEntries(rows.map((row) => [row.id, row.status]));
  };

  await end("order");
  expect(await readStatus()).toEqual({
    order: "refunded",
    other: "upgraded",
    personal: "active",
  });
  // Ada keeps Plus through the personal license, and Bob loses the seat.
  expect(await hasPlus(database, "ada")).toBe(true);
  expect(await hasPlus(database, "bob")).toBe(false);

  // A repeat changes nothing, also after the personal license ended.
  await end("personal");
  await end("order");
  expect(await readStatus()).toEqual({
    order: "refunded",
    other: "upgraded",
    personal: "refunded",
  });
});

test("a personal license that ended after the upgrade stays ended with its team", async () => {
  using client = new DatabaseSync(":memory:");
  const database = createDatabase(client);
  await addTeam(database);
  await database.insert(purchase).values({
    id: "personal",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_2",
    status: "upgraded",
  });
  await database
    .update(team)
    .set({ creditPurchaseId: "personal" })
    .where(eq(team.id, "team"));
  for (const id of ["personal", "order"]) {
    for (const query of getEndPurchaseQueries(database, {
      purchaseId: id,
      status: id === "order" ? "dispute_lost" : "refunded",
    })) {
      await query;
    }
  }
  const rows = await database
    .select({ id: purchase.id, status: purchase.status })
    .from(purchase)
    .orderBy(purchase.id);
  expect(rows).toEqual([
    { id: "order", status: "dispute_lost" },
    { id: "personal", status: "refunded" },
  ]);
  expect(await hasPlus(database, "ada")).toBe(false);
});
