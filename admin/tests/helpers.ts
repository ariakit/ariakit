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
import { auditLog, purchase, user } from "../src/schema.ts";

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
