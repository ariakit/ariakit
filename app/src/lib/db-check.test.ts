/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { mkdtempDisposableSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { index, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { expect, test } from "vitest";
import { checkMigrations } from "./db-check.ts";

const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  role: text("role").default("user"),
  nickname: text("nickname").notNull(),
});

const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("account_user").on(table.userId)],
);

const createUser =
  "CREATE TABLE `user` (`id` text PRIMARY KEY NOT NULL, `role` text DEFAULT 'user');";
const createAccount =
  "CREATE TABLE `account` (`id` text PRIMARY KEY NOT NULL, `user_id` text REFERENCES `user`(`id`) ON DELETE cascade);";
const createIndex = "CREATE INDEX `account_user` ON `account` (`user_id`);";
// The schema has no default, but a table with rows needs one to add the column.
const addNickname =
  "ALTER TABLE `user` ADD `nickname` text DEFAULT '' NOT NULL;";

async function check(migrations: Record<string, string>) {
  using directory = mkdtempDisposableSync(join(tmpdir(), "db-check-"));
  for (const [file, sql] of Object.entries(migrations)) {
    writeFileSync(join(directory.path, file), sql);
  }
  await checkMigrations(directory.path, { user, account });
}

test("accept migrations that create the tables, in the order of their numbers", async () => {
  await check({
    "9_first.sql": createUser + createAccount + createIndex,
    "10_next.sql": addNickname,
  });
});

test("refuse a migration that drops a table", async () => {
  // What Drizzle writes to change a column, without its pragmas.
  const replaceUser = `
    CREATE TABLE \`__new_user\` (\`id\` text PRIMARY KEY NOT NULL, \`nickname\` text NOT NULL);
    INSERT INTO \`__new_user\` SELECT \`id\`, '' FROM \`user\`;
    DROP TABLE \`user\`;
    ALTER TABLE \`__new_user\` RENAME TO \`user\`;
  `;
  const migrations = {
    "0000_first.sql": createUser + createAccount + createIndex,
    "0001_next.sql": replaceUser,
  };
  await expect(check(migrations)).rejects.toThrow(
    "0001_next.sql drops the table user",
  );
});

test("refuse migrations in a file that `cf` skips", async () => {
  const sql = createUser + createAccount + createIndex + addNickname;
  await expect(check({ ".0000_first.sql": sql })).rejects.toThrow(
    "missing: column user.id",
  );
});

test.each([
  {
    name: "a missing column",
    sql: createUser + createAccount + createIndex,
    error: "missing: column user.nickname TEXT NOT NULL",
  },
  {
    name: "a column that the schema does not have",
    sql: `${createUser}${createAccount}${createIndex}${addNickname}ALTER TABLE \`user\` ADD \`nick_name\` text;`,
    error: "not in the schema: column user.nick_name TEXT",
  },
  {
    name: "a missing default",
    sql:
      createUser.replace(" DEFAULT 'user'", "") +
      createAccount +
      createIndex +
      addNickname,
    error: "missing: default user.role 'user'",
  },
  {
    name: "a missing index",
    sql: createUser + createAccount + addNickname,
    error: "missing: CREATE INDEX account_user ON account (user_id)",
  },
  {
    name: "a unique constraint that the schema does not have",
    sql:
      createUser +
      createAccount.replace("`user_id` text", "`user_id` text UNIQUE") +
      createIndex +
      addNickname,
    error: "not in the schema: sqlite_autoindex_account_2",
  },
  {
    name: "a foreign key that does not cascade",
    sql:
      createUser +
      createAccount.replace(" ON DELETE cascade", "") +
      createIndex +
      addNickname,
    error: "missing: foreign key account.user_id REFERENCES user.id",
  },
])("refuse migrations with $name", async ({ sql, error }) => {
  await expect(check({ "0000_first.sql": sql })).rejects.toThrow(error);
});
