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
 * The ids of the people with Ariakit Plus, as a subquery with one `user_id`
 * column: one row for each active personal purchase, and one for each seat in a
 * team whose purchase is active. A person can have more than one row, and an
 * unlinked purchase has a null id. The site and the dashboard read Plus from
 * this one rule.
 */
// The names have their tables, because Drizzle leaves the table out of a query
// on one table, and inside a subquery `id` would be another column.
export const plusUserIds = sql`(
  select "purchase"."user_id" as "user_id" from "purchase"
  where "purchase"."license" = 'personal' and "purchase"."status" = 'active'
  union all
  select "seat"."user_id" from "seat"
  join "team" on "team"."id" = "seat"."team_id"
  join "purchase" on "purchase"."id" = "team"."purchase_id"
  where "purchase"."status" = 'active'
)`;

/** Whether the person of a row of `user` has Ariakit Plus. */
// SQLite moves the condition on `user_id` into each part of the subquery, so it
// reads only the purchases and seats of this person.
export const userHasPlus = sql<boolean>`exists (
  select 1 from ${plusUserIds} as "plus" where "plus"."user_id" = "user"."id"
)`.mapWith(Boolean);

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
