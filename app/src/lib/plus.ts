/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { purchase } from "./db-schema.ts";

/**
 * Returns whether a person has Ariakit Plus: a purchase or a license that no
 * full refund or lost dispute ended. It takes `user.id` and not a request, so
 * the site, the dashboard, the CLI, and the MCP server can all ask.
 */
export async function hasPlus<TSchema extends Record<string, unknown>>(
  database: BaseSQLiteDatabase<"async", unknown, TSchema>,
  userId: string,
) {
  const row = await database
    .select({ id: purchase.id })
    .from(purchase)
    .where(and(eq(purchase.userId, userId), eq(purchase.status, "active")))
    .limit(1)
    .get();
  return row != null;
}
