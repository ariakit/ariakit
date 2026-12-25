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
import type { ApiExample } from "ariakit/api-examples";
import { apiExamples, errorExamples } from "ariakit/api-examples";
import { CLIENT_HEADER, CLIENT_ID } from "ariakit/protocol";
import { afterEach, expect, test, vi } from "vitest";
import { session, user } from "./auth-schema.ts";
import { createDatabase } from "./database.test-helper.ts";
import { purchase } from "./db-schema.ts";
import { answerProgram } from "./program-api.ts";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2027, 0, 14);
const token = "token-mac";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Ada with two programs and a browser, and the requests of a program. */
async function createApi(client: DatabaseSync) {
  vi.useFakeTimers({ toFake: ["Date"], now });
  let isDown = false;
  const database = createDatabase(client, async () => {
    if (isDown) throw new Error("No connection for ada@example.com");
  });
  const email = "ada@example.com";
  await database.insert(user).values({ id: "ada", name: "", email });
  for (const [id, program] of [
    ["mac", CLIENT_ID],
    ["linux", CLIENT_ID],
    ["browser", null],
  ] as const) {
    await database.insert(session).values({
      id,
      token: `token-${id}`,
      userId: "ada",
      program,
      createdAt: new Date(now),
      updatedAt: new Date(now),
      expiresAt: new Date(now + 30 * DAY),
    });
  }

  const send = async (
    { method, path, signedIn }: ApiExample<unknown>["request"],
    headers: Record<string, string> = {},
  ) => {
    const response = await answerProgram(
      new Request(`https://next.ariakit.com${path}`, {
        method,
        headers: {
          [CLIENT_HEADER]: "cli",
          ...(signedIn && { authorization: `Bearer ${token}` }),
          ...headers,
        },
      }),
      { database },
    );
    const text = await response.text();
    return { status: response.status, answer: text ? JSON.parse(text) : null };
  };

  const getSession = async (id: string) =>
    (await database.select().from(session)).find((row) => row.id === id);

  const stop = () => {
    isDown = true;
  };

  return { database, send, getSession, stop };
}

const { request, status, answer } = apiExamples.session;
const signInError = {
  status: errorExamples.SIGN_IN.status,
  answer: errorExamples.SIGN_IN.answer,
};

test("a program reads whose account it uses", async () => {
  using client = new DatabaseSync(":memory:");
  const { database, send } = await createApi(client);
  expect(await send(request)).toEqual({ status, answer });
  // HTTP does not care about the letters of this word.
  const headers = { authorization: `bearer ${token}` };
  expect(await send(request, headers)).toEqual({ status, answer });

  await database.insert(purchase).values({
    id: "personal",
    userId: "ada",
    grantReason: "gift",
    license: "personal",
    status: "active",
  });
  expect(await send(request)).toEqual({
    status,
    answer: { ...answer, plus: true },
  });
});

test("only the token of a program that is signed in counts", async () => {
  using client = new DatabaseSync(":memory:");
  const { send, getSession } = await createApi(client);
  expect(await send(errorExamples.SIGN_IN.request)).toEqual(signInError);
  const forms: Record<string, string>[] = [
    { authorization: "Bearer another-token" },
    { authorization: token },
    { authorization: `Basic ${token}` },
    // The one of a browser, and a cookie as a browser sends it.
    { authorization: "Bearer token-browser" },
    { authorization: "", cookie: "better-auth.session_token=token-browser" },
    { authorization: "", cookie: `better-auth.session_token=${token}` },
  ];
  for (const headers of forms) {
    expect(await send(request, headers)).toEqual(signInError);
  }

  // The time starts again with each use, but the program writes it only once a
  // day.
  vi.setSystemTime(now + DAY - 1);
  expect(await send(request)).toEqual({ status, answer });
  expect((await getSession("mac"))?.updatedAt.getTime()).toBe(now);
  const lastUse = now + 29 * DAY;
  vi.setSystemTime(lastUse);
  expect(await send(request)).toEqual({ status, answer });
  expect(await getSession("mac")).toMatchObject({
    updatedAt: new Date(lastUse),
    expiresAt: new Date(lastUse + 30 * DAY),
  });
  vi.setSystemTime(lastUse + 30 * DAY - 1);
  expect(await send(request)).toEqual({ status, answer });
  // Nobody used the other program.
  const other = { authorization: "Bearer token-linux" };
  expect(await send(request, other)).toEqual(signInError);
});

test("a program signs out only itself", async () => {
  using client = new DatabaseSync(":memory:");
  const { send, getSession } = await createApi(client);
  const { request: end, status, answer } = apiExamples.endSession;
  const browser = { authorization: "Bearer token-browser" };
  expect(await send(end, browser)).toEqual({ status, answer });
  expect(await getSession("browser")).toBeDefined();

  // Nothing else is checked, so that a person can always sign out. The second
  // time, the program is signed out already.
  const headers = { [CLIENT_HEADER]: "" };
  expect(await send(end, headers)).toEqual({ status, answer });
  expect(await send(end, headers)).toEqual({ status, answer });
  expect(await send(request)).toEqual(signInError);
  const other = { authorization: "Bearer token-linux" };
  expect((await send(request, other)).status).toBe(200);
});

test("each problem has an answer of the contract", async () => {
  using client = new DatabaseSync(":memory:");
  const { send, stop } = await createApi(client);
  expect(await send(request, { [CLIENT_HEADER]: "website" })).toEqual({
    status: 400,
    answer: {
      code: "REQUEST",
      message: `The header ${CLIENT_HEADER} is missing.`,
    },
  });
  expect(await send({ ...request, path: "/api/cli/v1/other" })).toEqual({
    status: 400,
    answer: {
      code: "REQUEST",
      message: "There is no address GET /api/cli/v1/other",
    },
  });

  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  stop();
  const { status, answer } = errorExamples.SERVER;
  expect(await send(errorExamples.SERVER.request)).toEqual({ status, answer });
  expect(log.mock.calls).toEqual([
    ["GET /api/cli/v1/session: No connection for (email address)"],
  ]);
});
