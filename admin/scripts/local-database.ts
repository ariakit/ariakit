/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
// Prepares the local copies of both databases for `astro dev`. It always passes
// `--local`: the deploys of the site own the real tables.
//
// - `pnpm db-migrate-local` applies app/migrations to both local databases.
// - `pnpm db-seed-local` adds sample people, purchases, and changes.
import { spawnSync } from "node:child_process";
import {
  PREVIEW_DATABASE_ID,
  PRODUCTION_DATABASE_ID,
} from "../cloudflare.config.ts";

const command = process.argv[2];

function runCf(args: string[]) {
  const result = spawnSync("pnpm", ["exec", "cf", ...args, "--local"], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, CI: "true", CF_SEND_TELEMETRY: "false" },
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const DAY = 24 * 60 * 60 * 1000;

// Fixed dates, so the pages look the same on each run.
function daysAgo(days: number) {
  return Date.UTC(2026, 11, 20) - days * DAY;
}

function sqlText(value: string | number | null) {
  if (value === null) return "null";
  if (typeof value === "number") return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

function insert(
  table: string,
  rows: Array<Record<string, string | number | null>>,
) {
  return rows
    .map((row) => {
      const columns = Object.keys(row).join(", ");
      const values = Object.values(row).map(sqlText).join(", ");
      return `insert or ignore into ${table} (${columns}) values (${values});`;
    })
    .join("\n");
}

function getSeed(prefix: string) {
  const people = [
    {
      id: `${prefix}-ada`,
      email: `ada@${prefix}.example.com`,
      days: 40,
      verified: 1,
    },
    {
      id: `${prefix}-grace`,
      email: `grace@${prefix}.example.com`,
      days: 30,
      verified: 1,
    },
    {
      id: `${prefix}-alan`,
      email: `alan@${prefix}.example.com`,
      days: 12,
      verified: 1,
    },
    {
      id: `${prefix}-linus`,
      email: `linus@${prefix}.example.com`,
      days: 3,
      verified: 0,
    },
  ];
  return [
    insert(
      "user",
      people.map((person) => ({
        id: person.id,
        name: "",
        email: person.email,
        email_verified: person.verified,
        created_at: daysAgo(person.days),
        updated_at: daysAgo(person.days),
      })),
    ),
    insert("account", [
      {
        id: `${prefix}-a1`,
        account_id: `${prefix}-ada`,
        provider_id: "credential",
        user_id: `${prefix}-ada`,
        created_at: daysAgo(40),
        updated_at: daysAgo(40),
      },
      {
        id: `${prefix}-a2`,
        account_id: "1001",
        provider_id: "github",
        user_id: `${prefix}-ada`,
        created_at: daysAgo(39),
        updated_at: daysAgo(39),
      },
      {
        id: `${prefix}-a3`,
        account_id: "2002",
        provider_id: "google",
        user_id: `${prefix}-grace`,
        created_at: daysAgo(30),
        updated_at: daysAgo(30),
      },
      {
        id: `${prefix}-a4`,
        account_id: `${prefix}-alan`,
        provider_id: "credential",
        user_id: `${prefix}-alan`,
        created_at: daysAgo(12),
        updated_at: daysAgo(12),
      },
    ]),
    insert("purchase", [
      {
        id: `${prefix}-p1`,
        user_id: `${prefix}-grace`,
        stripe_account: "legacy",
        stripe_payment_id: `pi_${prefix}_grace`,
        stripe_customer_id: `cus_${prefix}_grace`,
        grant_reason: null,
        status: "active",
        created_at: daysAgo(400),
      },
      {
        id: `${prefix}-p2`,
        user_id: null,
        stripe_account: "legacy",
        stripe_payment_id: `pi_${prefix}_unlinked`,
        stripe_customer_id: `cus_${prefix}_unlinked`,
        grant_reason: null,
        status: "active",
        created_at: daysAgo(200),
      },
      {
        id: `${prefix}-p3`,
        user_id: `${prefix}-alan`,
        stripe_account: null,
        stripe_payment_id: null,
        stripe_customer_id: null,
        grant_reason: "Old subscriber, moved to a lifetime license.",
        status: "active",
        created_at: daysAgo(10),
      },
      {
        id: `${prefix}-p4`,
        user_id: `${prefix}-grace`,
        stripe_account: "fz-llc",
        stripe_payment_id: `pi_${prefix}_refund`,
        stripe_customer_id: `cus_${prefix}_grace`,
        grant_reason: null,
        status: "refunded",
        created_at: daysAgo(20),
      },
    ]),
    insert("audit_log", [
      {
        id: `${prefix}-l1`,
        staff_email: "dev@localhost",
        action: "grant",
        user_id: `${prefix}-alan`,
        purchase_id: `${prefix}-p3`,
        reason: "Old subscriber, moved to a lifetime license.",
        created_at: daysAgo(10),
      },
    ]),
  ].join("\n");
}

const databases = [
  { id: PRODUCTION_DATABASE_ID, prefix: "prod" },
  { id: PREVIEW_DATABASE_ID, prefix: "test" },
];

if (command === "migrate") {
  for (const { id } of databases) {
    runCf(["d1", "migrations", "apply", id, "--dir", "../app/migrations"]);
  }
} else if (command === "seed") {
  for (const { id, prefix } of databases) {
    runCf(["d1", "raw", id, "--sql", getSeed(prefix)]);
  }
  console.log("Added sample data to both local databases.");
} else {
  console.error("Use `migrate` or `seed`.");
  process.exit(1);
}
