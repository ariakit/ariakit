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
const label = "Three plans together";

testDoDontFit(path, {
  [label]: {
    do: "Show the plans together.",
    dont: "Put plans in tabs.",
  },
});

test("the plans together and in tabs", async ({ page }) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, label);
  for (const price of ["$6", "$10", "$24"]) {
    await expect(good.getByText(price)).toBeVisible();
  }
  const panel = bad.getByRole("tabpanel");
  await expect(panel).toHaveCount(1);
  await expect(panel).toContainText("$10");
  await bad.getByRole("tab", { name: "Duo" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(panel).toHaveCount(1);
  await expect(panel).toContainText("$24");

  // People can choose a plan in both scenes.
  for (const scene of [good, bad]) {
    await scene.getByRole("button", { name: "Choose Crew" }).click();
    await expect(
      scene.getByRole("button", { name: "Chosen Crew" }),
    ).toBeFocused();
  }
  await expect(good.getByRole("button", { name: /^Chosen/ })).toHaveCount(1);

  // The plans are columns beside each other, and rows where these don't fit.
  const getTops = () =>
    good.locator("ul").evaluateAll((lists) => {
      const tops = lists.map((list) => list.getBoundingClientRect().top);
      return { lists: lists.length, rows: new Set(tops).size };
    });
  expect(await getTops()).toEqual({ lists: 3, rows: 1 });
  await page.setViewportSize({ width: 320, height: 900 });
  await expect.poll(getTops).toEqual({ lists: 3, rows: 3 });
});
