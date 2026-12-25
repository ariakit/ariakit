/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { and, eq, gt, isNotNull } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { session, user } from "./auth-schema.ts";

type Database = BaseSQLiteDatabase<"async", unknown>;

const DAY = 24 * 60 * 60 * 1000;
// The same times as in the sign-in library (auth.ts).
const LIFETIME = 30 * DAY;
const UPDATE_AGE = DAY;

/** A person whose account a program uses. */
export interface ProgramUser {
  id: string;
  email: string;
}

/** The token of a program. Cookies never count here. */
function getToken(request: Request) {
  const header = request.headers.get("authorization");
  return header?.match(/^Bearer (\S+)$/i)?.[1];
}

/**
 * Returns the person whose account a program uses, or null when the request has
 * no token of a program that is signed in. The token of a session of the
 * website does not count.
 *
 * This does not ask the sign-in library, because `hidePrograms` hides these
 * sessions from it. The library also reads only cookies, and it answers with a
 * new cookie when it renews a session.
 */
export async function getProgramUser(
  database: Database,
  request: Request,
): Promise<ProgramUser | null> {
  const token = getToken(request);
  if (!token) return null;
  const now = Date.now();
  const found = await database
    .select({
      id: user.id,
      email: user.email,
      sessionId: session.id,
      updatedAt: session.updatedAt,
    })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(
      and(
        eq(session.token, token),
        isNotNull(session.program),
        gt(session.expiresAt, new Date(now)),
      ),
    )
    .get();
  if (!found) return null;
  const { id, email, sessionId, updatedAt } = found;
  if (now - updatedAt.getTime() >= UPDATE_AGE) {
    await database
      .update(session)
      .set({ updatedAt: new Date(now), expiresAt: new Date(now + LIFETIME) })
      .where(eq(session.id, sessionId));
  }
  return { id, email };
}

/** Ends the session of the program that sends the request, if it has one. */
export async function endProgram(database: Database, request: Request) {
  const token = getToken(request);
  if (!token) return;
  await database
    .delete(session)
    .where(and(eq(session.token, token), isNotNull(session.program)));
}
