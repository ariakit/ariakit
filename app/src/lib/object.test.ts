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
import { getOwn } from "./object.ts";

test("a key from an address reads only the keys of the record", () => {
  const messages: Record<string, string> = { complete: "Thank you." };
  expect(getOwn(messages, "complete")).toBe("Thank you.");
  expect(getOwn(messages, "__proto__")).toBe(undefined);
  expect(getOwn(messages, "toString")).toBe(undefined);
  expect(getOwn(messages, null)).toBe(undefined);
  // An inherited key that a loop over the record would list.
  const inherited: Record<string, string> = Object.create(messages);
  expect(getOwn(inherited, "complete")).toBe(undefined);
});
