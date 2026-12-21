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
import { formatAmount, formatNumber, parseAmount } from "../src/money.ts";

test("an amount that staff write becomes the smallest unit of its currency", () => {
  expect(parseAmount("297", "usd")).toBe(29_700);
  expect(parseAmount(" 148.5 ", "eur")).toBe(14_850);
  expect(parseAmount("9,700.00", "inr")).toBe(970_000);
  expect(parseAmount("1,234,567", "usd")).toBe(123_456_700);
  expect(parseAmount("500", "jpy")).toBe(500);
  // A comma only separates thousands, so these are not amounts.
  expect(parseAmount("148,50", "eur")).toBeNull();
  expect(parseAmount("9,70", "usd")).toBeNull();
  expect(parseAmount("1.005", "usd")).toBeNull();
  expect(parseAmount("5.5", "jpy")).toBeNull();
  // Stripe counts these in hundredths, but they have no fractions.
  expect(parseAmount("500", "ugx")).toBe(50_000);
  expect(parseAmount("5.5", "isk")).toBeNull();
  expect(parseAmount("$297", "usd")).toBeNull();
  expect(parseAmount("0", "usd")).toBeNull();
  expect(parseAmount("0.00", "usd")).toBeNull();
  expect(parseAmount("", "usd")).toBeNull();
});

test("an amount shows with its currency, or as staff can write it", () => {
  expect(formatAmount(970_000, "inr")).toBe("₹9,700.00");
  expect(formatAmount(23_700, "eur")).toBe("€237.00");
  expect(formatAmount(500, "jpy")).toBe("¥500");
  expect(formatNumber(970_000, "inr")).toBe("9,700.00");
  expect(formatNumber(500, "jpy")).toBe("500");
  expect(formatAmount(50_000, "ugx")).toBe("UGX\u00a0500");
  expect(formatNumber(50_000, "isk")).toBe("500");
  expect(parseAmount(formatNumber(82_092, "eur"), "eur")).toBe(82_092);
});
