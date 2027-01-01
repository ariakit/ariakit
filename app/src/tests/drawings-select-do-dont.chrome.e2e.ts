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

const recipePath = "/react/recipes/select/";

const borderName = "A wide select with a border";

testDoDontFit(recipePath, {
  [borderName]: {
    do: "Give a wide select a border.",
    dont: "Leave the border out.",
  },
});

test("only the border differs between the two wide selects", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath);
  const { good, bad } = await showDoDont(page, borderName);
  // In the light theme of this test, the border is a ring, so a box shadow.
  const goodSelect = good.getByRole("combobox");
  const badSelect = bad.getByRole("combobox");
  await expect(goodSelect).not.toHaveCSS("box-shadow", "none");
  await expect(badSelect).toHaveCSS("box-shadow", "none");
  for (const scene of [good, bad]) {
    const select = scene.getByRole("combobox", { name: "Repeat" });
    await expect(select).toHaveText("Every 2 days");
    await select.click();
    await page.getByRole("option", { name: "Every week" }).click();
    await expect(select).toHaveText("Every week");
    await expect(page.getByRole("listbox")).toHaveCount(0);
  }
  const goodBox = await goodSelect.boundingBox();
  const badBox = await badSelect.boundingBox();
  expect(goodBox?.width).toBeGreaterThan(200);
  expect(badBox?.width).toBe(goodBox?.width);
});
