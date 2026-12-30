/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { MAX_REQUESTS_PER_MINUTE } from "ariakit/protocol";
import { sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { rateLimit } from "./auth-schema.ts";

const MINUTE = 60 * 1000;

/**
 * Counts a request of an account, on all of its machines together. Returns the
 * seconds to wait when there were too many in this minute, or else 0.
 *
 * It uses the table of the sign-in library. The library deletes rows that are
 * older than its longest window, which is at least a minute. In our rows,
 * `lastRequest` is the start of the minute, so a program that asks again and
 * again does not wait for longer.
 */
export async function countRequest(
  database: BaseSQLiteDatabase<"async", unknown>,
  userId: string,
) {
  const now = Date.now();
  const isOver = sql`${rateLimit.lastRequest} <= ${now - MINUTE}`;
  // One statement, so two requests at the same time both count.
  const { count, start } = await database
    .insert(rateLimit)
    .values({
      id: crypto.randomUUID(),
      key: `cli:${userId}`,
      count: 1,
      lastRequest: now,
    })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${isOver} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${isOver} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count, start: rateLimit.lastRequest })
    .get();
  if (count <= MAX_REQUESTS_PER_MINUTE) return 0;
  return Math.ceil((start + MINUTE - now) / 1000);
}
