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
import type { DatabaseSync, SQLInputValue } from "node:sqlite";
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
  const run = (sql: string, params: SQLInputValue[], method: string) => {
    const statement = client.prepare(sql);
    statement.setReturnArrays(true);
    // With setReturnArrays, each row is an array, but the types of node:sqlite
    // say an object.
    const rows = statement.all(...params) as unknown as unknown[][];
    if (method !== "get") return { rows };
    // For one row, Drizzle wants the row itself, or undefined when there is
    // none, though its type asks for an array.
    return { rows: rows[0] as unknown[] };
  };
  return drizzle(
    async (sql, params, method) => {
      await onQuery?.("before", sql);
      const result = run(sql, params, method);
      await onQuery?.("after", sql);
      return result;
    },
    // D1 runs a batch as one transaction, and no other statement runs between
    // its statements, so this runs them with no await between them.
    async (queries) => {
      const [first] = queries;
      if (first) {
        await onQuery?.("before", first.sql);
      }
      client.exec("begin");
      try {
        const results = queries.map(({ sql, params, method }) =>
          run(sql, params, method),
        );
        client.exec("commit");
        return results;
      } catch (error) {
        client.exec("rollback");
        throw error;
      } finally {
        if (first) {
          await onQuery?.("after", first.sql);
        }
      }
    },
  );
}
