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
import { apiExamples, errorExamples } from "ariakit/api-examples";
import { CLIENT_HEADER } from "ariakit/protocol";
import { afterEach, expect, test, vi } from "vitest";
import { purchase } from "./db-schema.ts";
import { createProgramApi, DAY, now } from "./program-api.test-helper.ts";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const { request, status, answer } = apiExamples.session;
const signInError = {
  status: errorExamples.SIGN_IN.status,
  answer: errorExamples.SIGN_IN.answer,
};

test("a program reads whose account it uses", async () => {
  using client = new DatabaseSync(":memory:");
  const { database, send } = await createProgramApi(client);
  expect(await send(request)).toEqual({ status, answer });
  // HTTP does not care about the letters of this word.
  const headers = { authorization: "bearer token-mac" };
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
  const { send, getSession } = await createProgramApi(client);
  expect(await send(errorExamples.SIGN_IN.request)).toEqual(signInError);
  const forms: Record<string, string>[] = [
    { authorization: "Bearer another-token" },
    { authorization: "token-mac" },
    { authorization: "Basic token-mac" },
    // The one of a browser, and a cookie as a browser sends it.
    { authorization: "Bearer token-browser" },
    { authorization: "", cookie: "better-auth.session_token=token-browser" },
    { authorization: "", cookie: "better-auth.session_token=token-mac" },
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
  const { send, getSession } = await createProgramApi(client);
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

test("an account can make 60 requests in a minute", async () => {
  using client = new DatabaseSync(":memory:");
  const { ask, send } = await createProgramApi(client);
  const linux = { authorization: "Bearer token-linux" };
  // All machines of a person count together.
  for (let i = 0; i < 30; i++) {
    vi.setSystemTime(now + i * 1000);
    expect((await send(request)).status).toBe(200);
    expect((await send(request, linux)).status).toBe(200);
  }
  const limitError = {
    status: errorExamples.LIMIT.status,
    answer: errorExamples.LIMIT.answer,
  };
  vi.setSystemTime(now + 45_500);
  expect(await send(request)).toEqual(limitError);
  const refused = await ask(request, linux);
  expect(refused.status).toBe(429);
  expect(refused.headers.get("retry-after")).toBe("15");
  const bob = { authorization: "Bearer token-bob" };
  expect((await send(request, bob)).status).toBe(200);
  // The person can still sign out.
  expect((await send(apiExamples.endSession.request, linux)).status).toBe(204);

  // The requests that were refused do not make the time longer.
  vi.setSystemTime(now + 60_000 - 1);
  expect(await send(request)).toEqual(limitError);
  vi.setSystemTime(now + 60_000);
  expect((await send(request)).status).toBe(200);
});

test("a program that is too old learns how to update", async () => {
  using client = new DatabaseSync(":memory:");
  const { send, getSession } = await createProgramApi(client);
  const old = { "user-agent": "ariakit/2.0.4 (macOS)" };
  const { status, answer } = errorExamples.UPGRADE;
  expect(await send(request, old)).toEqual({ status, answer });
  // Also without a sign-in.
  const { request: signedOutRequest } = errorExamples.SIGN_IN;
  expect(await send(signedOutRequest, old)).toEqual({ status, answer });
  expect((await send(apiExamples.endSession.request, old)).status).toBe(204);
  expect(await getSession("mac")).toBeUndefined();
});

test("each problem has an answer of the contract", async () => {
  using client = new DatabaseSync(":memory:");
  const { send, stop } = await createProgramApi(client);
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
