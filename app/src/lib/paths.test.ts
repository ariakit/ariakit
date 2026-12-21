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
import { getLocalPath, withNext } from "./paths.ts";

const origin = "https://ariakit.com";

test("a sign-in returns only to a page of this site", () => {
  expect(getLocalPath("/plus/checkout/?license=team#pay", origin)).toBe(
    "/plus/checkout/?license=team#pay",
  );
  expect(getLocalPath("/plus/../plus/", origin)).toBe("/plus/");
  for (const value of [
    null,
    "",
    "plus/",
    "//evil.example/plus/",
    "/\\evil.example/plus/",
    "/a/..//evil.example/plus/",
    "/a/../\\evil.example/plus/",
    "https://evil.example/plus/",
    "https://ariakit.com/plus/",
    "javascript:alert(1)",
  ]) {
    expect(getLocalPath(value, origin)).toBe(null);
  }
});

test("a sign-in page keeps the page that it returns to", () => {
  expect(withNext("/sign-in/", null)).toBe("/sign-in/");
  expect(withNext("/sign-in/", "/plus/checkout/?license=team")).toBe(
    "/sign-in/?next=%2Fplus%2Fcheckout%2F%3Flicense%3Dteam",
  );
});
