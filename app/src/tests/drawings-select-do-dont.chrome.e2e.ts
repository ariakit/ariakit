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
const componentPath = "/react/components/select/";

const groupName = "A wide select with a surface";
const valueName = "A select that shows the size";

testDoDontFit(recipePath, {
  [groupName]: {
    do: "Use a surface or a border.",
    dont: "Leave out both.",
  },
});

testDoDontFit(componentPath, {
  [valueName]: {
    do: "Show the value in the button.",
    dont: "Use a menu button that says “Size”.",
  },
});

test("only the surface differs between the two wide selects", async ({
  page,
}) => {
  await gotoAndSettle(page, recipePath);
  const { good, bad } = await showDoDont(page, groupName);
  const goodSelect = good.getByRole("combobox");
  const badSelect = bad.getByRole("combobox");
  // A color without an alpha channel, or with an alpha of zero.
  await expect(goodSelect).toHaveCSS("background-color", /^[^/]+$/);
  await expect(badSelect).toHaveCSS("background-color", /\/ 0\)$/);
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

test("the select shows a new size, and the menu button doesn’t", async ({
  page,
}) => {
  await gotoAndSettle(page, componentPath);
  const { good, bad } = await showDoDont(page, valueName);
  const select = good.getByRole("combobox", { name: "Size" });
  await expect(select).toHaveText("Medium");
  await expect(good).toContainText("$4.60");
  await select.click();
  await expect(
    page.getByRole("option", { name: "Medium", selected: true }),
  ).toBeVisible();
  await page.getByRole("option", { name: "Large" }).click();
  await expect(select).toHaveText("Large");
  await expect(good).toContainText("$5.20");

  const button = bad.getByRole("button", { name: "Size" });
  await expect(button).toHaveText("Size");
  await expect(bad).toContainText("$4.60");
  await button.click();
  await expect(
    page.getByRole("menuitemradio", { name: "Medium", checked: true }),
  ).toBeVisible();
  await page.getByRole("menuitemradio", { name: "Large" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(bad).toContainText("$5.20");
  await expect(button).toHaveText("Size");
});
