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
import type { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";

const migrations = join(import.meta.dirname, "../../migrations");

/** Runs before and after each statement, with its SQL. */
export type QueryHook = (
  time: "before" | "after",
  sql: string,
) => Promise<void>;

/**
 * Runs the migrations on an empty SQLite database, and returns it as a Drizzle
 * database. The caller owns the client.
 */
export function createDatabase(client: DatabaseSync, onQuery?: QueryHook) {
  for (const file of readdirSync(migrations).sort()) {
    if (!file.endsWith(".sql")) continue;
    client.exec(readFileSync(join(migrations, file), "utf8"));
  }
  return drizzle(async (sql, params, method) => {
    await onQuery?.("before", sql);
    const statement = client.prepare(sql);
    statement.setReturnArrays(true);
    // With setReturnArrays, each row is an array, but the types of node:sqlite
    // say an object.
    const rows = statement.all(...params) as unknown as unknown[][];
    await onQuery?.("after", sql);
    if (method !== "get") return { rows };
    // For one row, Drizzle wants the row itself, or undefined when there is
    // none, though its type asks for an array.
    return { rows: rows[0] as unknown[] };
  });
}
