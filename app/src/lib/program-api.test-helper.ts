/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { DatabaseSync } from "node:sqlite";
import type { ApiExample } from "ariakit/api-examples";
import { CLIENT_HEADER, CLIENT_ID } from "ariakit/protocol";
import { vi } from "vitest";
import { session, user } from "./auth-schema.ts";
import { createDatabase } from "./database.test-helper.ts";
import type { ProgramApi } from "./program-api.ts";
import { answerProgram } from "./program-api.ts";
import { createTestStore } from "./versions.test-helper.ts";

export const DAY = 24 * 60 * 60 * 1000;
export const now = Date.UTC(2027, 0, 14);

/**
 * Ada with two programs and a browser, Bob with one program, and the requests
 * of a program. The first program of Ada sends them by default. The caller owns
 * the client and must restore the clock.
 */
export async function createProgramApi(client: DatabaseSync) {
  vi.useFakeTimers({ toFake: ["Date"], now });
  let isDown = false;
  const database = createDatabase(client, async () => {
    if (isDown) throw new Error("No connection for ada@example.com");
  });
  await database.insert(user).values([
    { id: "ada", name: "", email: "ada@example.com" },
    { id: "bob", name: "", email: "bob@example.com" },
  ]);
  for (const [id, userId, program] of [
    ["mac", "ada", CLIENT_ID],
    ["linux", "ada", CLIENT_ID],
    ["browser", "ada", null],
    ["bob", "bob", CLIENT_ID],
  ] as const) {
    await database.insert(session).values({
      id,
      token: `token-${id}`,
      userId,
      program,
      createdAt: new Date(now),
      updatedAt: new Date(now),
      expiresAt: new Date(now + 30 * DAY),
    });
  }
  const store = createTestStore();
  const api: ProgramApi = { database, store };

  const ask = (
    { method, path, signedIn }: ApiExample<unknown>["request"],
    headers: Record<string, string> = {},
  ) =>
    answerProgram(
      new Request(`https://next.ariakit.com${path}`, {
        method,
        headers: {
          [CLIENT_HEADER]: "cli",
          ...(signedIn && { authorization: "Bearer token-mac" }),
          ...headers,
        },
      }),
      api,
    );

  const send = async (...args: Parameters<typeof ask>) => {
    const response = await ask(...args);
    const text = await response.text();
    return { status: response.status, answer: text ? JSON.parse(text) : null };
  };

  /** Asks for an address such as `list?group=dialog`. */
  const get = (path: string, headers?: Record<string, string>) =>
    send(
      { method: "GET", path: `/api/cli/v1/${path}`, signedIn: true },
      headers,
    );

  const getSession = async (id: string) =>
    (await database.select().from(session)).find((row) => row.id === id);

  const stop = () => {
    isDown = true;
  };

  return { api, database, store, ask, send, get, getSession, stop };
}
