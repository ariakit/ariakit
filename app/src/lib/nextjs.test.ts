/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

import { expect, test } from "vitest";
import {
  getNextjsPreviewId,
  getNextjsUrlFromRequest,
  isNextjsPreviewId,
} from "./nextjs.ts";

test.each([
  {
    name: "uses NEXTJS_PORT for localhost requests",
    requestUrl: "https://localhost/react/previews/counter-nextjs/",
    path: "/react/previews/counter-nextjs/",
    env: { NEXTJS_PORT: "4322" },
    expected: "http://localhost:4322/react/previews/counter-nextjs/",
  },
  {
    name: "uses the default port for localhost requests without NEXTJS_PORT",
    requestUrl: "http://localhost/react/previews/counter-nextjs/",
    path: "/react/previews/counter-nextjs/",
    expected: "http://localhost:3000/react/previews/counter-nextjs/",
  },
  {
    name: "maps 127.0.0.1 requests to localhost",
    requestUrl: "https://127.0.0.1/react/previews/counter-nextjs/",
    path: "/react/previews/counter-nextjs/",
    env: { NEXTJS_PORT: "4323" },
    expected: "http://localhost:4323/react/previews/counter-nextjs/",
  },
  {
    name: "maps 0.0.0.0 requests to localhost",
    requestUrl: "https://0.0.0.0/react/previews/counter-nextjs/",
    path: "/react/previews/counter-nextjs/",
    env: { NEXTJS_PORT: "4324" },
    expected: "http://localhost:4324/react/previews/counter-nextjs/",
  },
  {
    name: "uses the origin of NEXTJS_URL for app Preview deployments",
    requestUrl: "https://0b265ff1-pr-123.preview.ariakit.com/react/previews/",
    path: "/counter-nextjs",
    env: { NEXTJS_URL: "https://5e6f7a8b-pr-123.nextjs.ariakit.com/ignored" },
    expected: "https://5e6f7a8b-pr-123.nextjs.ariakit.com/counter-nextjs",
  },
  {
    name: "preserves the query with NEXTJS_URL",
    requestUrl:
      "https://pr-123.preview.ariakit.com/react/previews/counter-nextjs/?lang=fr",
    path: "/counter-nextjs",
    env: { NEXTJS_URL: "https://pr-123.nextjs.ariakit.com/?lang=en" },
    expected: "https://pr-123.nextjs.ariakit.com/counter-nextjs?lang=fr",
  },
  {
    name: "uses NEXTJS_URL on hosts other than preview subdomains",
    requestUrl: "https://pr-123-ariakit-preview.ariakit.workers.dev/react/",
    path: "/counter-nextjs",
    env: { NEXTJS_URL: "https://0b265ff1-ariakit-nextjs.ariakit.workers.dev" },
    expected:
      "https://0b265ff1-ariakit-nextjs.ariakit.workers.dev/counter-nextjs",
  },
  {
    name: "ignores NEXTJS_URL for localhost requests",
    requestUrl: "http://localhost/react/previews/counter-nextjs/",
    path: "/counter-nextjs",
    env: { NEXTJS_PORT: "4325", NEXTJS_URL: "https://pr-1.nextjs.ariakit.com" },
    expected: "http://localhost:4325/counter-nextjs",
  },
  {
    name: "ignores a NEXTJS_URL that is not a URL",
    requestUrl: "https://pr-123.preview.ariakit.com/react/previews/",
    path: "/counter-nextjs",
    env: { NEXTJS_URL: "not-a-url" },
    expected: "https://pr-123.nextjs.ariakit.com/counter-nextjs",
  },
  {
    name: "ignores a NEXTJS_URL that is not an HTTP URL",
    requestUrl: "https://pr-123.preview.ariakit.com/react/previews/",
    path: "/counter-nextjs",
    env: { NEXTJS_URL: "javascript:alert(1)" },
    expected: "https://pr-123.nextjs.ariakit.com/counter-nextjs",
  },
  {
    name: "ignores an empty NEXTJS_URL",
    requestUrl: "https://preview.ariakit.com/react/previews/",
    path: "/counter-nextjs",
    env: { NEXTJS_URL: "" },
    expected: "https://main.nextjs.ariakit.com/counter-nextjs",
  },
  {
    name: "maps preview subdomains to the Next.js Preview of the same name",
    requestUrl: "https://pr-123.preview.ariakit.com/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected:
      "https://pr-123.nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "preserves the request protocol and query for preview subdomains",
    requestUrl:
      "http://pr-123.preview.ariakit.com/react/previews/counter-nextjs/?lang=fr",
    path: "/counter-nextjs",
    expected: "http://pr-123.nextjs.ariakit.com/counter-nextjs?lang=fr",
  },
  {
    name: "maps the staging host to the main Next.js Preview",
    requestUrl: "https://preview.ariakit.com/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "https://main.nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "uses NEXTJS_URL on the staging host",
    requestUrl: "https://preview.ariakit.com/react/previews/counter-nextjs/",
    path: "/counter-nextjs",
    env: { NEXTJS_URL: "https://0b265ff1.nextjs.ariakit.com" },
    expected: "https://0b265ff1.nextjs.ariakit.com/counter-nextjs",
  },
  {
    name: "maps nested preview subdomains to the production Next.js domain",
    requestUrl: "https://a.pr-123.preview.ariakit.com/react/previews/",
    path: "/counter-nextjs",
    expected: "https://nextjs.ariakit.com/counter-nextjs",
  },
  {
    name: "maps workers.dev hosts to the production Next.js domain",
    requestUrl: "https://pr-123-ariakit-preview.ariakit.workers.dev/react/",
    path: "/counter-nextjs",
    expected: "https://nextjs.ariakit.com/counter-nextjs",
  },
  {
    name: "maps ariakit.com requests to the production Next.js domain",
    requestUrl: "https://next.ariakit.com/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "https://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "maps the bare ariakit.com domain to the production Next.js domain",
    requestUrl: "https://ariakit.com/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "https://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "preserves the request protocol for ariakit.com requests",
    requestUrl: "http://next.ariakit.com/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "http://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "maps ariakit.org requests to the production Next.js domain",
    requestUrl: "https://legacy.ariakit.org/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "https://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "maps the bare ariakit.org domain to the production Next.js domain",
    requestUrl: "https://ariakit.org/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "https://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "maps unknown hosts to the production Next.js domain",
    requestUrl: "https://example.com/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "https://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "preserves the request protocol for unknown hosts",
    requestUrl: "http://example.com/react/previews/",
    path: "/react/previews/counter-nextjs/",
    expected: "http://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "falls back to the production Next.js domain for malformed URLs",
    requestUrl: "://",
    path: "/react/previews/counter-nextjs/",
    expected: "https://nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "normalizes paths without a leading slash",
    requestUrl: "https://pr-123.preview.ariakit.com/react/previews/",
    path: "react/previews/counter-nextjs/",
    expected:
      "https://pr-123.nextjs.ariakit.com/react/previews/counter-nextjs/",
  },
  {
    name: "preserves shared filter state for localhost requests",
    requestUrl:
      "http://localhost:4321/react/previews/combobox-select-nextjs-app-router/?lang=fr&status=draft&status=published",
    path: "/combobox-select-nextjs-app-router",
    env: { NEXTJS_PORT: "9000" },
    expected:
      "http://localhost:9000/combobox-select-nextjs-app-router?lang=fr&status=draft&status=published",
  },
  {
    name: "preserves encoded query values",
    requestUrl:
      "http://localhost/react/previews/counter-nextjs/?q=a%20b%26c&q=%E2%9C%93",
    path: "/counter-nextjs",
    expected: "http://localhost:3000/counter-nextjs?q=a%20b%26c&q=%E2%9C%93",
  },
  {
    name: "omits an empty query",
    requestUrl: "http://localhost/react/previews/counter-nextjs/?",
    path: "/counter-nextjs",
    expected: "http://localhost:3000/counter-nextjs",
  },
  {
    name: "preserves the query for nested preview ids",
    requestUrl: "https://ariakit.com/react/previews/menu-nextjs/nested/?tab=2",
    path: "/menu-nextjs/nested",
    expected: "https://nextjs.ariakit.com/menu-nextjs/nested?tab=2",
  },
  {
    name: "preserves the query for unknown hosts",
    requestUrl: "https://example.com/react/previews/counter-nextjs/?lang=fr",
    path: "/counter-nextjs",
    expected: "https://nextjs.ariakit.com/counter-nextjs?lang=fr",
  },
])("getNextjsUrlFromRequest $name", ({ requestUrl, path, env, expected }) => {
  expect(getNextjsUrlFromRequest({ requestUrl, path, env })).toBe(expected);
});

test("getNextjsPreviewId handles stripped preview ids", () => {
  expect(getNextjsPreviewId("/react/previews/counter-nextjs/")).toBe(
    "counter-nextjs",
  );
  expect(getNextjsPreviewId("/react/previews/counter-nextjs")).toBe(
    "counter-nextjs",
  );
});

test("getNextjsPreviewId handles Next.js examples nested in a recipe", () => {
  expect(getNextjsPreviewId("/react/previews/tabs/nextjs/")).toBe(
    "tabs/nextjs",
  );
  expect(getNextjsPreviewId("/react/previews/tabs/nextjs-pages/")).toBe(
    "tabs/nextjs-pages",
  );
});

test("getNextjsPreviewId handles nested ids under a Next.js preview", () => {
  expect(getNextjsPreviewId("/react/previews/counter-nextjs/nested/")).toBe(
    "counter-nextjs/nested",
  );
});

test("getNextjsPreviewId ignores source path segments", () => {
  expect(
    getNextjsPreviewId("/react/previews/sandbox/counter-nextjs/"),
  ).toBeNull();
});

test("getNextjsPreviewId ignores non-Next.js preview ids", () => {
  expect(getNextjsPreviewId("/react/previews/disclosure/")).toBeNull();
  expect(
    getNextjsPreviewId("/react/previews/counter/nested-nextjs/"),
  ).toBeNull();
});

test("isNextjsPreviewId checks the first preview id segment", () => {
  expect(isNextjsPreviewId("counter-nextjs/nested")).toBe(true);
  expect(isNextjsPreviewId("counter/nested-nextjs")).toBe(false);
});
