/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { expect, test } from "vitest";
import { user } from "./auth-schema.ts";
import { purchase } from "./db-schema.ts";
import { hasPlus } from "./plus.ts";

const migrations = join(import.meta.dirname, "../../migrations");

/** Runs the migrations on the client, and returns it as a Drizzle database. */
function createDatabase(client: DatabaseSync) {
  for (const file of readdirSync(migrations).sort()) {
    if (!file.endsWith(".sql")) continue;
    client.exec(readFileSync(join(migrations, file), "utf8"));
  }
  return drizzle(async (sql, params, method) => {
    const statement = client.prepare(sql);
    statement.setReturnArrays(true);
    const rows = statement.all(...params);
    return {
      rows: method === "get" ? (rows[0] as unknown as unknown[]) : rows,
    };
  });
}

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
