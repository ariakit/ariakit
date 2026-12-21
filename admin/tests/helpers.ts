/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { env } from "cloudflare:workers";
import type { Database } from "../src/database.ts";
import { createDatabase } from "../src/database.ts";
import { auditLog, purchase, seat, team, user } from "../src/schema.ts";

export const staffEmail = "staff@ariakit.org";

/** The production database of the tests, with two people. */
export async function createTestDatabase(d1: D1Database = env.DB) {
  const database = createDatabase(d1);
  await database.insert(user).values([
    { id: "ada", name: "", email: "ada@example.com" },
    { id: "grace", name: "", email: "grace@example.com" },
  ]);
  return database;
}

export function addPurchase(
  database: Database,
  values: typeof purchase.$inferInsert,
) {
  return database.insert(purchase).values(values);
}

export function readLog(database: Database) {
  return database.select().from(auditLog).orderBy(auditLog.createdAt);
}

export function readPurchases(database: Database) {
  return database.select().from(purchase).orderBy(purchase.id);
}

/** A team that Ada bought and owns, with a seat for Grace. */
export async function addTeam(database: Database) {
  await addPurchase(database, {
    id: "order",
    userId: "ada",
    stripeAccount: "fz-llc",
    stripePaymentId: "pi_team",
    license: "team",
  });
  await database.insert(team).values({
    id: "team",
    name: "Ada's Team",
    ownerId: "ada",
    purchaseId: "order",
  });
  await database.insert(seat).values({ teamId: "team", userId: "grace" });
}
