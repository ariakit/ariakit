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
import { waitForPackages } from "./wait-for-packages.ts";

const registry = "https://registry.example.com";
const options = { registry, timeout: 5000, interval: 1 };
const react = { name: "@ariakit/react", version: "1.0.1" };
const utils = { name: "@ariakit/utils", version: "2.0.0" };

/** Each package goes through its answers, and stays at the last one. */
function stubNpm(answers: Record<string, (() => Response)[]>) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    const [answer, ...rest] = answers[url.replace(`${registry}/`, "")] ?? [];
    if (!answer) throw new Error(`Unknown address ${url}`);
    if (rest.length) {
      answers[url.replace(`${registry}/`, "")] = rest;
    }
    return answer();
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const ok = () => new Response();
const notFound = () => new Response(null, { status: 404 });

function versions(archive: string, ...names: string[]) {
  const dist = { tarball: `${registry}/${archive}` };
  const entries = names.map((name) => [name, { dist }]);
  return () => Response.json({ versions: Object.fromEntries(entries) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("waits until npm has each version and its archive", async () => {
  const fetchMock = stubNpm({
    "@ariakit%2Freact": [
      versions("react.tgz", "1.0.0"),
      () => new Response(null, { status: 503 }),
      versions("react.tgz", "1.0.0", "1.0.1"),
    ],
    "react.tgz": [notFound, ok],
    "@ariakit%2Futils": [notFound, versions("utils.tgz", "2.0.0")],
    "utils.tgz": [ok],
  });
  await waitForPackages([react, utils], options);
  const urls = fetchMock.mock.calls.map(([url]) => url);
  expect(urls.filter((url) => url.endsWith("react"))).toHaveLength(4);
  expect(urls.filter((url) => url.endsWith("react.tgz"))).toHaveLength(2);
  expect(urls.filter((url) => url.endsWith("utils"))).toHaveLength(2);
});

test("says after the timeout what npm does not have", async () => {
  stubNpm({
    "@ariakit%2Freact": [notFound, versions("react.tgz", "1.0.1")],
    "react.tgz": [ok],
    "@ariakit%2Futils": [versions("utils.tgz", "1.0.0")],
  });
  await expect(
    waitForPackages([react, utils], { ...options, timeout: 100 }),
  ).rejects.toThrow(
    /^npm still does not have all packages:\n- @ariakit\/utils@2\.0\.0: Error: No such version$/,
  );
});
