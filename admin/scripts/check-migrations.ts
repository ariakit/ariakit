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
// each database should have exactly those migrations:
//
// - A migration that a database lacks: the site has not deployed it there yet,
//   and the dashboard would read a column that does not exist.
// - A migration that only a database has: the database is ahead of this commit,
//   such as after a deploy of a newer commit.
//
// Only production stops the deploy. The previews of pull requests can change
// the preview database, so a difference there is a warning: the preview pages
// of the dashboard can fail until the next push to main migrates it.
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
  { label: "production", id: PRODUCTION_DATABASE_ID, required: true },
  { label: "preview", id: PREVIEW_DATABASE_ID, required: false },
];

let failed = false;

for (const { label, id, required } of databases) {
  let names: string[];
  try {
    names = readApplied(id);
  } catch (error) {
    if (required) throw error;
    console.log(
      `::warning::Could not read the migrations of the ${label} database.`,
    );
    continue;
  }
  const applied = new Set(names);
  const missing = local.filter((name) => !applied.has(name));
  const unknown = [...applied].filter((name) => !local.includes(name));
  const problems = [];
  if (missing.length) {
    const fix = required
      ? "Deploy the site first."
      : "The next push to main migrates it.";
    problems.push(`The ${label} database lacks ${missing.join(", ")}. ${fix}`);
  }
  if (unknown.length) {
    problems.push(
      `The ${label} database has ${unknown.join(", ")}, which this commit lacks.`,
    );
  }
  for (const problem of problems) {
    if (required) {
      failed = true;
      console.error(problem);
    } else {
      // A GitHub Actions annotation on the run.
      console.log(`::warning::${problem}`);
    }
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
