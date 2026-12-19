/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { constants, DatabaseSync } from "node:sqlite";

interface MigrationJournal {
  entries: { idx: number; tag: string }[];
}

function checkFiles(directory: string, suffix: string, expected: string[]) {
  const files = readdirSync(directory).filter((file) => file.endsWith(suffix));
  if (files.sort().join() === expected.sort().join()) return;
  throw new Error(
    `The journal expects these files in ${directory}: ${expected.join(", ")}. Found: ${files.join(", ")}.`,
  );
}

/**
 * Checks that the migrations are complete, and that they run on an empty
 * database without dropping a table. D1 cannot turn off foreign keys, so
 * dropping `user` also deletes every account and session, with no error.
 */
export function checkMigrations(directory: string) {
  const meta = join(directory, "meta");
  const journal: MigrationJournal = JSON.parse(
    readFileSync(join(meta, "_journal.json"), "utf8"),
  );
  const tags = journal.entries.map((entry) => entry.tag);
  const snapshots = journal.entries.map(
    (entry) => `${String(entry.idx).padStart(4, "0")}_snapshot.json`,
  );
  // `cf` applies each SQL file that it finds, and Drizzle compares the tables
  // with the last snapshot that it finds, also when the journal names neither.
  checkFiles(
    directory,
    ".sql",
    tags.map((tag) => `${tag}.sql`),
  );
  checkFiles(meta, "_snapshot.json", snapshots);

  using db = new DatabaseSync(":memory:");
  const droppedTables: string[] = [];
  db.setAuthorizer((action, table) => {
    if (action === constants.SQLITE_DROP_TABLE && table) {
      droppedTables.push(table);
    }
    return constants.SQLITE_OK;
  });
  for (const tag of tags) {
    db.exec(readFileSync(join(directory, `${tag}.sql`), "utf8"));
    if (!droppedTables.length) continue;
    throw new Error(
      `${tag}.sql drops the table ${droppedTables.join(", ")}, and D1 would also delete the rows that point to it. To change a column, add a new one, copy the values, drop the old one, and rename the new one.`,
    );
  }
}

function checkSchema() {
  // The command also exits with 0 when it writes the missing migration, and
  // when it fails on a renamed column, so this reads its answer.
  const output = execFileSync("drizzle-kit", ["generate"], {
    encoding: "utf8",
  });
  if (output.includes("No schema changes")) return;
  throw new Error(
    `The tables changed without a migration. Run \`pnpm -F app run db-generate\` and commit the new files.\n${output}`,
  );
}

if (import.meta.main) {
  checkMigrations("migrations");
  checkSchema();
}
