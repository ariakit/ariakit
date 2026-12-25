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
import { isOlderProgram } from "./program.ts";

test.each([
  ["ariakit/3.0.0-beta.9 (macOS)", "3.0.0-beta.10", true],
  ["ariakit/3.0.0-beta.10 (macOS)", "3.0.0-beta.10", false],
  ["ariakit/3.0.0-beta.11 (macOS)", "3.0.0-beta.10", false],
  ["ariakit/3.0.0-beta.10 (macOS)", "3.0.0", true],
  ["ariakit/3.0.0 (macOS)", "3.0.0-beta.10", false],
  ["ariakit/3.0.0", "3.0.0", false],
  ["ariakit/3.9.1", "3.10.0", true],
  ["ariakit/4.0.0", "3.10.0", false],
  // Not a version of our program.
  ["ariakit/next", "3.0.0", false],
  ["node", "3.0.0", false],
  [null, "3.0.0", false],
])("%s is before %s: %s", (userAgent, version, expected) => {
  expect(isOlderProgram(userAgent, version)).toBe(expected);
});
