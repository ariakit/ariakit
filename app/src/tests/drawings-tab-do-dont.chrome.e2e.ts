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

const path = "/react/components/tab/";
const label = "Three plans side by side";

testDoDontFit(path, {
  [label]: {
    do: "Show plans side by side.",
    dont: "Put plans in tabs.",
  },
});

test("the tabs show one plan at a time", async ({ page }) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, label);
  for (const price of ["$6", "$10", "$24"]) {
    await expect(good.getByText(price)).toBeVisible();
  }
  const panel = bad.getByRole("tabpanel");
  await expect(panel).toHaveCount(1);
  await expect(panel).toContainText("$6");
  await bad.getByRole("tab", { name: "Duo" }).click();
  await expect(panel).toHaveCount(1);
  await expect(panel).toContainText("$10");
  await page.keyboard.press("ArrowRight");
  await expect(panel).toHaveCount(1);
  await expect(panel).toContainText("$24");
});
