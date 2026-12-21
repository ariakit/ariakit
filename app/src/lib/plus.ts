/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { user } from "./auth-schema.ts";
import { purchase } from "./db-schema.ts";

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

export interface EndPurchaseParams {
  purchaseId: string;
  /** A full refund, or a lost dispute. */
  status: "refunded" | "dispute_lost";
}

/**
 * The statements that end a purchase after a full refund or a lost dispute. Run
 * them in this order in one batch, which D1 runs as one transaction. A repeat
 * changes nothing.
 *
 * An ended team purchase ends Plus for each seat of its team. If the team took
 * the credit of a personal purchase, that personal license is active again,
 * unless it ended in another way since the upgrade.
 */
export function getEndPurchaseQueries<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  { purchaseId, status }: EndPurchaseParams,
) {
  return [
    database
      .update(purchase)
      .set({ status })
      .where(
        and(
          eq(purchase.id, purchaseId),
          inArray(purchase.status, ["active", "upgraded"]),
        ),
      ),
    database
      .update(purchase)
      .set({ status: "active" })
      .where(
        and(
          eq(purchase.status, "upgraded"),
          // The credit of the team of this purchase, once the purchase ended.
          sql`${purchase.id} in (
            select "team"."credit_purchase_id" from "team"
            join "purchase" as "ended" on "ended"."id" = "team"."purchase_id"
            where "team"."purchase_id" = ${purchaseId}
            and "ended"."status" in ('refunded', 'dispute_lost')
          )`,
        ),
      ),
  ] as const;
}
