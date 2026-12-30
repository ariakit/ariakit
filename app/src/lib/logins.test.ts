/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { DatabaseSync } from "node:sqlite";
import { CLIENT_ID } from "ariakit/protocol";
import { afterEach, expect, test, vi } from "vitest";
import { session, user } from "./auth-schema.ts";
import { createDatabase } from "./database.test-helper.ts";
import { endLogin, getLogins } from "./logins.ts";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2027, 0, 14);

afterEach(() => {
  vi.useRealTimers();
});

interface SessionParams {
  id: string;
  userId?: string;
  program?: string | null;
  userAgent?: string;
  /** Days since the sign-in. */
  age?: number;
  /** Days since the last use. */
  unused?: number;
}

/** Ada and Bob, with the given sessions. */
async function createSessions(client: DatabaseSync, sessions: SessionParams[]) {
  vi.useFakeTimers({ toFake: ["Date"], now });
  const database = createDatabase(client);
  for (const id of ["ada", "bob"]) {
    const email = `${id}@example.com`;
    await database.insert(user).values({ id, name: "", email });
  }
  for (const { id, age = 0, unused = 0, ...params } of sessions) {
    await database.insert(session).values({
      id,
      token: `token-${id}`,
      userId: "ada",
      program: CLIENT_ID,
      createdAt: new Date(now - age * DAY),
      updatedAt: new Date(now - unused * DAY),
      expiresAt: new Date(now + (30 - unused) * DAY),
      ...params,
    });
  }
  return database;
}

test("list the programs of a person without their tokens", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createSessions(client, [
    { id: "mac", userAgent: "ariakit/3.0.0 (macOS)", age: 40, unused: 3 },
    { id: "linux", userAgent: "ariakit/3.0.0-beta.1 (Linux)", age: 2 },
    // Anyone can send another text.
    { id: "other", userAgent: "ariakit/3.0.0 (your computer)", unused: 29 },
    { id: "old", userAgent: "ariakit/3.0.0 (Windows)", age: 60, unused: 30 },
    { id: "website", program: null },
    { id: "bob", userId: "bob" },
  ]);
  expect(await getLogins(database, "ada")).toEqual([
    {
      id: "linux",
      system: "Linux",
      createdAt: now - 2 * DAY,
      lastUsedAt: now,
    },
    {
      id: "mac",
      system: "macOS",
      createdAt: now - 40 * DAY,
      lastUsedAt: now - 3 * DAY,
    },
    {
      id: "other",
      system: undefined,
      createdAt: now,
      lastUsedAt: now - 29 * DAY,
    },
  ]);
});

test("a person signs out only programs of their own", async () => {
  using client = new DatabaseSync(":memory:");
  const database = await createSessions(client, [
    { id: "mac" },
    { id: "linux" },
    { id: "website", program: null },
    { id: "bob", userId: "bob" },
  ]);
  // The second time, the program is signed out already.
  for (const id of ["mac", "website", "bob", "mac"]) {
    await endLogin(database, { id, userId: "ada" });
  }
  const sessions = await database.select({ id: session.id }).from(session);
  expect(sessions.map(({ id }) => id).sort()).toEqual([
    "bob",
    "linux",
    "website",
  ]);
});
