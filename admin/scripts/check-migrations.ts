/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Runs before each deploy. The dashboard reads the tables of app/migrations, so
// both databases must have exactly those migrations:
//
// - A migration that a database lacks: the site has not deployed it there yet,
//   and the dashboard would read a column that does not exist.
// - A migration that only a database has: the database is ahead of this commit,
//   such as after a deploy of a newer commit.
//
// It only reads. The deploys of the site apply the migrations.
import { spawnSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import {
  PREVIEW_DATABASE_ID,
  PRODUCTION_DATABASE_ID,
} from "../cloudflare.config.ts";

const MIGRATIONS = join(import.meta.dirname, "../../app/migrations");

interface RawResult {
  results: { columns: string[]; rows: unknown[][] };
}

function readApplied(databaseId: string) {
  const result = spawnSync(
    "pnpm",
    [
      "exec",
      "cf",
      "d1",
      "raw",
      databaseId,
      "--sql",
      "select name from d1_migrations order by id",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  if (result.status !== 0) {
    throw new Error(`Could not read the migrations of ${databaseId}.`);
  }
  const [first]: RawResult[] = JSON.parse(result.stdout);
  return (first?.results.rows ?? []).map(([name]) => String(name));
}

const local = (await readdir(MIGRATIONS))
  .filter((name) => name.endsWith(".sql"))
  .toSorted();

const databases = [
  { label: "production", id: PRODUCTION_DATABASE_ID },
  { label: "preview", id: PREVIEW_DATABASE_ID },
];

let failed = false;

for (const { label, id } of databases) {
  const applied = new Set(readApplied(id));
  const missing = local.filter((name) => !applied.has(name));
  const unknown = [...applied].filter((name) => !local.includes(name));
  if (missing.length) {
    failed = true;
    console.error(
      `The ${label} database lacks ${missing.join(", ")}. Deploy the site first.`,
    );
  }
  if (unknown.length) {
    failed = true;
    console.error(
      `The ${label} database has ${unknown.join(", ")}, which this commit lacks.`,
    );
  }
  if (!missing.length && !unknown.length) {
    console.log(
      `The ${label} database has the ${local.length} migrations of this commit.`,
    );
  }
}

if (failed) {
  process.exit(1);
}
