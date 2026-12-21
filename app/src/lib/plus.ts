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
import { purchase, team } from "./db-schema.ts";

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
 *
 * A lost dispute also replaces a full refund, because a refund that fails later
 * makes only a refunded purchase active again.
 */
export function getEndPurchaseQueries<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  { purchaseId, status }: EndPurchaseParams,
) {
  const ending =
    status === "dispute_lost"
      ? (["active", "upgraded", "refunded"] as const)
      : (["active", "upgraded"] as const);
  return [
    database
      .update(purchase)
      .set({ status })
      .where(
        and(eq(purchase.id, purchaseId), inArray(purchase.status, ending)),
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

/**
 * The statements that make a purchase active again after Stripe marks its full
 * refund as failed, so that the buyer got no money back. Run them in this order
 * in one batch. A repeat changes nothing.
 *
 * This undoes `getEndPurchaseQueries`. A personal purchase whose amount counts
 * toward an active team goes back to `upgraded`, and the personal license that
 * an ended team gave back goes back to `upgraded` when the team is active
 * again. When that license and the team purchase have different accounts now,
 * because staff moved one of them, the license stays as it is and does not
 * count toward the team anymore. Seats stay through the refund, so a team gives
 * Plus to its seats again.
 */
export function getRestorePurchaseQueries<
  TSchema extends Record<string, unknown>,
>(database: BaseSQLiteDatabase<"async", unknown, TSchema>, purchaseId: string) {
  // The purchase counts toward an active team.
  const creditOfActiveTeam = sql`exists (
    select 1 from "team"
    join "purchase" as "teamPurchase" on "teamPurchase"."id" = "team"."purchase_id"
    where "team"."credit_purchase_id" = ${purchase.id}
    and "teamPurchase"."status" = 'active'
  )`;
  return [
    database
      .update(purchase)
      .set({
        status: sql`case when ${creditOfActiveTeam} then 'upgraded' else 'active' end`,
      })
      .where(and(eq(purchase.id, purchaseId), eq(purchase.status, "refunded"))),
    // `is not` also compares the empty accounts after a deletion.
    database
      .update(team)
      .set({ creditPurchaseId: null })
      .where(
        and(
          eq(team.purchaseId, purchaseId),
          sql`(
            select ${purchase.userId} from ${purchase}
            where ${purchase.id} = ${team.creditPurchaseId}
          ) is not (
            select ${purchase.userId} from ${purchase}
            where ${purchase.id} = ${team.purchaseId}
          )`,
        ),
      ),
    database
      .update(purchase)
      .set({ status: "upgraded" })
      .where(
        and(
          eq(purchase.status, "active"),
          // The credit of the team of this purchase, once it is active again.
          sql`${purchase.id} in (
            select "team"."credit_purchase_id" from "team"
            join "purchase" as "restored" on "restored"."id" = "team"."purchase_id"
            where "team"."purchase_id" = ${purchaseId}
            and "restored"."status" = 'active'
          )`,
        ),
      ),
  ] as const;
}
