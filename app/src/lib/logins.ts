/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, desc, eq, gt, isNotNull } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { z } from "zod";
import { session } from "./auth-schema.ts";
import { getProgramSystem } from "./program.ts";

type Database = BaseSQLiteDatabase<"async", unknown>;

/** A machine where a program such as `ariakit` is signed in. */
export interface Login {
  /** The id of the session. The page never gets its token. */
  id: string;
  /** Such as `macOS`. */
  system?: string;
  /** In milliseconds. */
  createdAt: number;
  /** In milliseconds. It can be up to a day too old. */
  lastUsedAt: number;
}

/** The programs of a person that are signed in, the last used one first. */
export async function getLogins(
  database: Database,
  userId: string,
): Promise<Login[]> {
  const sessions = await database
    .select({
      id: session.id,
      userAgent: session.userAgent,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    })
    .from(session)
    .where(
      and(
        eq(session.userId, userId),
        isNotNull(session.program),
        gt(session.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(session.updatedAt), desc(session.createdAt));
  return sessions.map(({ id, userAgent, createdAt, updatedAt }) => ({
    id,
    system: getProgramSystem(userAgent),
    createdAt: createdAt.getTime(),
    lastUsedAt: updatedAt.getTime(),
  }));
}

/** The body of a request that signs out a program. */
export const loginActionSchema = z.object({
  action: z.literal("end"),
  id: z.string().max(100),
});

export interface EndLoginParams {
  /** The id of the session. */
  id: string;
  /** The person who sends the request. */
  userId: string;
}

/** Signs out a program of this person. One that is signed out stays so. */
export async function endLogin(
  database: Database,
  { id, userId }: EndLoginParams,
) {
  await database
    .delete(session)
    .where(
      and(
        eq(session.id, id),
        eq(session.userId, userId),
        isNotNull(session.program),
      ),
    );
}
