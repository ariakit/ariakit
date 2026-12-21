/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { eq, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { user } from "./auth-schema.ts";

/**
 * Whether the person of a row of `user` has Ariakit Plus: an active personal
 * purchase, or a seat in a team whose purchase is active. The site and the
 * dashboard select it, so both follow one rule.
 */
// The names have their tables, because Drizzle leaves the table out of a query
// on one table, and inside these subqueries `id` would be another column.
export const userHasPlus = sql<boolean>`(exists (
  select 1 from "purchase"
  where "purchase"."user_id" = "user"."id"
    and "purchase"."license" = 'personal'
    and "purchase"."status" = 'active'
) or exists (
  select 1 from "seat"
  join "team" on "team"."id" = "seat"."team_id"
  join "purchase" on "purchase"."id" = "team"."purchase_id"
  where "seat"."user_id" = "user"."id" and "purchase"."status" = 'active'
))`.mapWith(Boolean);

/**
 * Returns whether a person has Ariakit Plus, as `userHasPlus` describes. It
 * takes `user.id` and not a request, so the site, the dashboard, the CLI, and
 * the MCP server can all ask.
 */
export async function hasPlus<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  userId: string,
) {
  const row = await database
    .select({ value: userHasPlus })
    .from(user)
    .where(eq(user.id, userId))
    .get();
  return row?.value ?? false;
}
