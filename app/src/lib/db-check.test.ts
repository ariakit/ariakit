/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  mkdirSync,
  mkdtempDisposableSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { checkMigrations } from "./db-check.ts";

const createUser = "CREATE TABLE `user` (`id` text PRIMARY KEY, `name` text);";

/** Writes two migrations with the files that Drizzle writes for them. */
function createMigrations(sql: string) {
  const directory = mkdtempDisposableSync(join(tmpdir(), "db-check-"));
  const write = (file: string, content: string) =>
    writeFileSync(join(directory.path, file), content);
  mkdirSync(join(directory.path, "meta"));
  write("0000_first.sql", createUser);
  write("0001_next.sql", sql);
  write("meta/0000_snapshot.json", "{}");
  write("meta/0001_snapshot.json", "{}");
  const entries = [
    { idx: 0, tag: "0000_first" },
    { idx: 1, tag: "0001_next" },
  ];
  write("meta/_journal.json", JSON.stringify({ entries }));
  return directory;
}

const addColumn = "ALTER TABLE `user` ADD `nickname` text;";

// What Drizzle writes to make a column optional, without its pragmas.
const replaceUser = `
  CREATE TABLE \`__new_user\` (\`id\` text PRIMARY KEY, \`name\` text);
  INSERT INTO \`__new_user\` SELECT \`id\`, \`name\` FROM \`user\`;
  DROP TABLE \`user\`;
  ALTER TABLE \`__new_user\` RENAME TO \`user\`;
`;

test("accept a new column", () => {
  using directory = createMigrations(addColumn);
  expect(() => checkMigrations(directory.path)).not.toThrow();
});

test("refuse a migration that replaces a table", () => {
  using directory = createMigrations(replaceUser);
  expect(() => checkMigrations(directory.path)).toThrow(
    "0001_next.sql drops the table user",
  );
});

test.each(["0001_next.sql", "meta/0001_snapshot.json"])(
  "refuse a migration without %s",
  (file) => {
    using directory = createMigrations(addColumn);
    rmSync(join(directory.path, file));
    expect(() => checkMigrations(directory.path)).toThrow(
      "The journal expects",
    );
  },
);

test.each(["0002_extra.sql", "meta/0002_snapshot.json"])(
  "refuse %s when the journal does not name it",
  (file) => {
    using directory = createMigrations(addColumn);
    writeFileSync(join(directory.path, file), "");
    expect(() => checkMigrations(directory.path)).toThrow(
      "The journal expects",
    );
  },
);
