/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";

const path = "/react/components/combobox/";
const name = "A combobox that says that nothing matches";

testDoDontFit(path, {
  [name]: {
    do: "Say that nothing matches.",
    dont: "Leave the popup empty.",
  },
});

test("only one of the two comboboxes says that nothing matches", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const { figure, good, bad } = await showDoDont(page, name);
  // The status has the same text for screen readers.
  const message = good
    .locator("[aria-hidden]")
    .filter({ hasText: "No languages found" });
  // The lists show from the start, but they don't take the focus.
  await expect(page.locator(":focus")).toHaveCount(0);
  await expect(message).toBeVisible();
  await expect(good.getByRole("status")).toHaveText("No languages found");
  await expect(bad).not.toContainText("No languages found");

  /** Checks that the page still scrolls with the pointer over a popup. */
  const expectPageScroll = async (scene: Locator) => {
    const getScroll = () => page.evaluate(() => window.scrollY);
    await scene.locator("[data-open]").hover();
    const scroll = await getScroll();
    await page.mouse.wheel(0, 40);
    await expect.poll(getScroll).toBeGreaterThan(scroll);
  };

  const getHeight = async () => (await figure.boundingBox())?.height;
  const height = await getHeight();
  for (const scene of [good, bad]) {
    const input = scene.getByRole("combobox", { name: "Subtitles" });
    const options = scene.getByRole("option");
    await expect(input).toHaveValue("Latin");
    await expect(options).toHaveCount(0);
    await expectPageScroll(scene);
    await input.fill("du");
    await expect(options).toHaveText(["Dutch"]);
    await expectPageScroll(scene);
    await options.click();
    await expect(input).toHaveValue("Dutch");
    await input.fill("");
    await expect(options).toHaveCount(8);
    // The list scrolls now, but it isn't a stop for the Tab key.
    await input.press("Tab");
    await expect(scene.locator(":focus")).toHaveCount(0);
  }
  await expect(good).not.toContainText("No languages found");
  // The page below the drawing stays in place.
  expect(height).toBeGreaterThan(0);
  expect(await getHeight()).toBe(height);
});
