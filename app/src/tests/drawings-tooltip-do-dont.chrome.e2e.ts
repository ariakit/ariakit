/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

const path = "/react/components/tooltip/";
const passwordRule = "A password field with its rule";
const rule = "Use 10 or more characters.";

testDoDontFit(path, {
  [passwordRule]: {
    do: "Put what people need on the page.",
    dont: "Hide it in a tooltip.",
  },
});

test("the rule is on the page, or only in the tooltip", async ({ page }) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, passwordRule);
  const goodField = good.getByLabel("New password");
  const badField = bad.getByLabel("New password");
  await expect(good.getByText(rule)).toBeVisible();
  await expect(goodField).toHaveAccessibleDescription(rule);
  await expect(badField).toHaveAccessibleDescription("");
  // The button beside the label doesn't move the field.
  const goodBox = await goodField.boundingBox();
  const badBox = await badField.boundingBox();
  expect(badBox?.y).toBeCloseTo(goodBox?.y ?? 0, 0);

  const tooltip = page.locator(".ui-tooltip", { hasText: rule });
  await expect(tooltip).toHaveCount(0);
  await goodField.focus();
  await page.keyboard.press("Tab");
  await expect(
    bad.getByRole("button", { name: "Password rule" }),
  ).toBeFocused();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(badField).toBeFocused();
  await expect(tooltip).toBeHidden();
  await bad.getByRole("button", { name: "Password rule" }).hover();
  await expect(tooltip).toBeVisible();
});
