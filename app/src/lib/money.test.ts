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
import { formatPrice, toWholePrice } from "./money.ts";

test("a price has no cents, and never shows less than the buyer pays", () => {
  expect(formatPrice(29700, "usd")).toBe("$297");
  expect(formatPrice(23760, "eur")).toBe("€238");
  expect(formatPrice(970_001, "inr")).toBe("₹9,701");
  expect(formatPrice(0, "gbp")).toBe("£0");
  // Yen have no cents.
  expect(formatPrice(4500, "jpy")).toBe("¥4,500");
  expect(toWholePrice(1, "usd")).toBe(1);
});
