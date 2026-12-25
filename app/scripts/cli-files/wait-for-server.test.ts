/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { afterEach, expect, test, vi } from "vitest";
import { waitForServer } from "./wait-for-server.ts";

const site = "https://site.example.com";
const options = { site, timeout: 5000, interval: 1 };
const version = { id: "2027-01-15", commit: "b" };

/** The server goes through its answers, and stays at the last one. */
function stubServer(...answers: (() => Response)[]) {
  const fetchMock = vi.fn(async (_url: string) => {
    const [answer, ...rest] = answers;
    if (!answer) throw new Error("No answer left");
    if (rest.length) {
      answers = rest;
    }
    return answer();
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function names(version: string | null, commit: string | null) {
  return () => Response.json({ version, commit, names: {} });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("waits until the server has the version", async () => {
  const fetchMock = stubServer(
    names(null, null),
    names("2027-01-14", "a"),
    () => new Response(null, { status: 503 }),
    () => new Response("<html>"),
    names(version.id, version.commit),
  );
  await waitForServer(version, options);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(
    Array.from({ length: 5 }, () => `${site}/api/cli/v1/names`),
  );
});

test.for([
  { answer: names("2027-01-14", "b"), problem: "has version 2027-01-14" },
  { answer: names(version.id, "a"), problem: "of commit a, and not" },
  {
    answer: () => new Response(null, { status: 500 }),
    problem: `500 for ${site}/api/cli/v1/names`,
  },
])("says after the timeout: $problem", async ({ answer, problem }) => {
  stubServer(answer);
  await expect(
    waitForServer(version, { ...options, timeout: 100 }),
  ).rejects.toThrow(problem);
});

test("stops a request that gets no answer", async () => {
  const fetchMock = vi.fn(
    (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason));
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  await expect(
    waitForServer(version, { ...options, timeout: 100 }),
  ).rejects.toThrow("No answer");
});
