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
import { constants, DatabaseSync } from "node:sqlite";
import {
  generateSQLiteDrizzleJson,
  generateSQLiteMigration,
} from "drizzle-kit/api";
import * as authSchema from "./auth-schema.ts";
import * as dbSchema from "./db-schema.ts";

/**
 * Runs the migrations that `cf d1 migrations apply` finds, in its order. It
 * reads the number of each file, skips hidden files and links, and ignores
 * Drizzle's journal.
 */
function runMigrations(db: DatabaseSync, directory: string) {
  const files = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => name.endsWith(".sql") && !name.startsWith("."));
  files.sort(
    (a, b) =>
      Number.parseInt(a, 10) - Number.parseInt(b, 10) || (a < b ? -1 : 1),
  );
  const droppedTables: string[] = [];
  db.setAuthorizer((action, table) => {
    if (action === constants.SQLITE_DROP_TABLE && table) {
      droppedTables.push(table);
    }
    return constants.SQLITE_OK;
  });
  for (const file of files) {
    db.exec(readFileSync(join(directory, file), "utf8"));
    if (!droppedTables.length) continue;
    throw new Error(
      `${file} drops the table ${droppedTables.join(", ")}, and D1 would also delete the rows that point to it. To change a column, add a new one, copy the values, drop the old one, and rename the new one.`,
    );
  }
}

/** Describes each column, default, foreign key, and index in a line. */
function describeTables(db: DatabaseSync) {
  // Indexes are compared without quotes, because SQLite changes them when a
  // migration renames a column. The index of an inline constraint, such as
  // UNIQUE, has only a name.
  const rows = db
    .prepare(`
      SELECT concat_ws(' ', 'column', t.name || '.' || c.name, c.type,
        CASE WHEN c.pk THEN 'PRIMARY KEY ' || c.pk END,
        CASE WHEN c."notnull" THEN 'NOT NULL' END) AS line
      FROM sqlite_schema t, pragma_table_xinfo(t.name) c
      WHERE t.type = 'table'
      UNION ALL
      SELECT concat_ws(' ', 'default', t.name || '.' || c.name, c.dflt_value)
      FROM sqlite_schema t, pragma_table_xinfo(t.name) c
      WHERE t.type = 'table' AND c.dflt_value IS NOT NULL
      UNION ALL
      SELECT concat_ws(' ', 'foreign key', t.name || '.' || f."from",
        'REFERENCES', f."table" || '.' || f."to",
        'ON UPDATE', f.on_update, 'ON DELETE', f.on_delete)
      FROM sqlite_schema t, pragma_foreign_key_list(t.name) f
      WHERE t.type = 'table'
      UNION ALL
      SELECT coalesce(replace(replace(sql, '"', ''), char(96), ''), name)
      FROM sqlite_schema
      WHERE type = 'index'
    `)
    .all();
  return new Set(rows.map((row) => String(row.line)));
}

/**
 * Checks that the migrations turn an empty database into the tables of the
 * Drizzle schema, and that they never drop a table. D1 cannot turn off foreign
 * keys, so dropping `user` also deletes every account and session, with no
 * error.
 */
export async function checkMigrations(
  directory: string,
  schema: Record<string, unknown>,
) {
  using migrated = new DatabaseSync(":memory:");
  runMigrations(migrated, directory);

  using expected = new DatabaseSync(":memory:");
  const statements = await generateSQLiteMigration(
    await generateSQLiteDrizzleJson({}),
    await generateSQLiteDrizzleJson(schema),
  );
  expected.exec(statements.join("\n"));

  const migratedLines = describeTables(migrated);
  const expectedLines = describeTables(expected);
  const missing = [...expectedLines.difference(migratedLines)];
  // A migration can only add a required column to a table with rows when it has
  // a default, so the database can have a default that the schema does not
  // have.
  const unexpected = [...migratedLines.difference(expectedLines)].filter(
    (line) => !line.startsWith("default "),
  );
  if (!missing.length && !unexpected.length) return;
  throw new Error(
    [
      "The migrations do not create the tables of the schema. Run `pnpm -F app run db-generate`, or correct the migration if it is not deployed yet.",
      ...missing.map((line) => `- missing: ${line}`),
      ...unexpected.map((line) => `- not in the schema: ${line}`),
    ].join("\n"),
  );
}

if (import.meta.main) {
  await checkMigrations("migrations", { ...authSchema, ...dbSchema });
}
